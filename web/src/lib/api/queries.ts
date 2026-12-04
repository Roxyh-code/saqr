import { queryOptions } from "@tanstack/react-query";
import { ContractError } from "./decode";
import type { Batch, InvoiceStatus, Locale, SaqrApi } from "./contracts";

const terminal = new Set<InvoiceStatus>(["READY", "NEEDS_MANUAL_REVIEW", "FAILED"]);
export function isTerminal(status: InvoiceStatus): boolean { return terminal.has(status); }
export function batchPollInterval(batch: Batch | undefined): number | false {
  if (!batch || batch.invoices.length === 0) return false;
  return batch.invoices.some(invoice => !isTerminal(invoice.status)) ? 1000 : false;
}

export const queryKeys = {
  clients: () => ["clients"] as const,
  batch: (id: string) => ["batch", id] as const,
  invoice: (id: string) => ["invoice", id] as const,
  reports: (id: string) => ["report", id] as const,
  report: (id: string, locale: Locale) => ["report", id, locale] as const,
};

export function clientsQuery(api: Pick<SaqrApi, "listClients">) {
  return queryOptions({ queryKey: queryKeys.clients(), queryFn: ({ signal }) => api.listClients(signal) });
}

export function batchQuery(api: Pick<SaqrApi, "getBatch">, id: string) {
  return queryOptions({
    queryKey: queryKeys.batch(id),
    queryFn: async ({ signal }) => {
      const batch = await api.getBatch(id, signal);
      if (batch.id !== id) throw new ContractError("batch identity");
      return batch;
    },
    refetchInterval: query => query.state.status === "error" ? false : batchPollInterval(query.state.data),
    refetchIntervalInBackground: false,
    enabled: id.length > 0,
  });
}
export function invoiceQuery(api: Pick<SaqrApi, "getInvoice">, id: string) {
  return queryOptions({
    queryKey: queryKeys.invoice(id),
    queryFn: async ({ signal }) => {
      const detail = await api.getInvoice(id, signal);
      if (detail.id !== id) throw new ContractError("invoice identity");
      return detail;
    },
    enabled: id.length > 0,
    refetchInterval: query => query.state.status !== "error" && query.state.data && !isTerminal(query.state.data.status) ? 1000 : false,
    refetchIntervalInBackground: false,
  });
}
export function reportQuery(api: SaqrApi, id: string, locale: Locale) {
  return queryOptions({ queryKey: queryKeys.report(id, locale), queryFn: ({ signal }) => api.getReport(id, locale, signal), enabled: id.length > 0 });
}
