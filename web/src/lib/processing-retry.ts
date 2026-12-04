import type { Batch, SaqrApi } from "./api/contracts";

export class RetryError extends Error {
  constructor(message: string, public readonly uncertain = false) {
    super(message);
    this.name = "RetryError";
  }
}

/** Single admission, fresh eligibility check, and no replay after an uncertain write. */
export function createRetryController() {
  let active = false;
  const uncertain = new Set<string>();
  return async (
    api: Pick<SaqrApi, "getBatch" | "retryInvoice">, batchId: string, invoiceId: string,
  ): Promise<Batch> => {
    if (active) throw new RetryError("Another retry is already in progress.");
    if (uncertain.has(invoiceId)) throw new RetryError("Retry could not be confirmed. Refresh the batch before taking further action.", true);
    active = true;
    try {
      let before: Batch;
      try { before = await api.getBatch(batchId); }
      catch { throw new RetryError("Couldn’t confirm invoice status. Try again."); }
      const invoice = before.id === batchId ? before.invoices.find(item => item.id === invoiceId) : undefined;
      if (invoice?.status !== "FAILED" || invoice.retryable !== true) throw new RetryError("This invoice is not available for retry.");
      try {
        await api.retryInvoice(invoiceId);
        const after = await api.getBatch(batchId);
        const updated = after.id === batchId ? after.invoices.find(item => item.id === invoiceId) : undefined;
        if (!updated || updated.status === "FAILED") throw new Error("Retry not confirmed");
        return after;
      } catch {
        uncertain.add(invoiceId);
        throw new RetryError("Retry could not be confirmed. Refresh the batch before taking further action.", true);
      }
    } finally {
      active = false;
    }
  };
}
