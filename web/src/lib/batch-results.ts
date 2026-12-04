import type { Batch, InvoiceSummary } from "./api/contracts";
import { isTerminal } from "./api/queries";

export const batchFilters = [
  { id: "all", label: "All" }, { id: "high", label: "High" },
  { id: "medium", label: "Medium" }, { id: "review", label: "Review" },
  { id: "failed", label: "Failed" }, { id: "clear", label: "Clear" },
  { id: "checking", label: "Checking" },
] as const;
export type BatchFilter = typeof batchFilters[number]["id"];
type Category = Exclude<BatchFilter, "all">;
const rank: Record<Category, number> = { high: 0, medium: 1, review: 2, failed: 3, checking: 4, clear: 5 };

export function invoiceCategory(invoice: InvoiceSummary): Category {
  if (invoice.status === "FAILED") return "failed";
  if (invoice.status === "NEEDS_MANUAL_REVIEW") return "review";
  if (invoice.status !== "READY") return "checking";
  if (invoice.risk_level === "HIGH") return "high";
  if (invoice.risk_level === "MEDIUM") return "medium";
  return "clear";
}

export function selectInvoices(batch: Batch, filter: BatchFilter) {
  return batch.invoices.map((invoice, index) => ({ invoice, index, category: invoiceCategory(invoice) }))
    .filter(row => filter === "all" || row.category === filter)
    .sort((a, b) => rank[a.category] - rank[b.category] || a.index - b.index);
}

export function batchPresentation(batch: Batch) {
  const total = batch.progress.total;
  const processed = batch.progress.ready + batch.progress.manual_review + batch.progress.failed;
  const terminal = total > 0 && batch.invoices.every(invoice => isTerminal(invoice.status));
  const categories = batch.invoices.map(invoiceCategory);
  const counts = {
    all: total, high: 0, medium: 0, review: 0, failed: 0, clear: 0, checking: 0,
  };
  for (const category of categories) counts[category] += 1;
  const phase = total === 0 ? "empty" : !terminal ? "processing"
    : batch.status === "FAILED" ? "failed" : batch.status === "COMPLETED_WITH_REVIEW" ? "review" : "complete";
  const unquantified = batch.vat_at_risk_unquantified_invoice_count ?? null;
  return {
    terminal, processed, phase, counts, clear: counts.clear,
    attention: counts.high + counts.medium + counts.review + counts.failed,
    unquantified,
    unknownRiskAmount: unquantified === null
      ? batch.invoices.some(invoice => ["high", "medium"].includes(invoiceCategory(invoice)) && invoice.input_vat_fils === null)
      : unquantified > 0,
  } as const;
}
