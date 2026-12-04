import { describe, expect, it, vi } from "vitest";
import { batchPresentation, selectInvoices } from "@/lib/batch-results";
import { createRetryController, RetryError } from "@/lib/processing-retry";
import { createMockApi } from "@/lib/api/mock";
import { decodeBatch, ContractError } from "@/lib/api/decode";
import { createHttpApi } from "@/lib/api/http";
import type { Batch, InvoiceSummary } from "@/lib/api/contracts";

const invoice = (id: string, status: InvoiceSummary["status"], risk_level: InvoiceSummary["risk_level"] = null): InvoiceSummary => ({
  id, invoice_number: null, status, risk_level, input_vat_fils: null,
});
const batch = (): Batch => ({
  id: "b", status: "COMPLETED_WITH_REVIEW", currency: "AED",
  progress: { total: 6, ready: 4, manual_review: 1, failed: 1 },
  vat_at_risk_fils: 125000, vat_at_risk_unquantified_invoice_count: 2,
  invoices: [invoice("clear", "READY"), invoice("review", "NEEDS_MANUAL_REVIEW"),
    invoice("medium", "READY", "MEDIUM"), { ...invoice("failed", "FAILED"), retryable: true },
    invoice("high", "READY", "HIGH"), invoice("legacy-clear", "READY", "CLEAR")],
});

describe("batch presentation", () => {
  it("distinguishes processed from clear, preserves API money and unquantified count", () => {
    expect(batchPresentation(batch())).toMatchObject({
      terminal: true, processed: 6, attention: 4, clear: 2, phase: "review",
      unquantified: 2, unknownRiskAmount: true,
    });
    const legacy = batch();
    delete legacy.vat_at_risk_unquantified_invoice_count;
    expect(batchPresentation(legacy).unquantified).toBeNull();
    expect(batchPresentation(legacy).unknownRiskAmount).toBe(true);
  });
  it("does not equate unprocessed or review/failed invoices with clear", () => {
    const input = batch();
    input.invoices[0].status = "EXTRACTING";
    input.progress.ready = 3;
    input.status = "PROCESSING";
    expect(batchPresentation(input)).toMatchObject({ terminal: false, clear: 1, phase: "processing", processed: 5 });
  });
  it("sorts by risk, then review/failed, active, clear, keeping original fallback index", () => {
    expect(selectInvoices(batch(), "all").map(row => [row.invoice.id, row.index])).toEqual([
      ["high", 4], ["medium", 2], ["review", 1], ["failed", 3], ["clear", 0], ["legacy-clear", 5],
    ]);
    expect(selectInvoices(batch(), "review").map(row => row.invoice.id)).toEqual(["review"]);
    expect(selectInvoices(batch(), "failed").map(row => row.invoice.id)).toEqual(["failed"]);
    expect(selectInvoices(batch(), "clear").map(row => row.invoice.id)).toEqual(["clear", "legacy-clear"]);
    expect(selectInvoices(batch(), "checking")).toEqual([]);
    const input = batch();
    selectInvoices(input, "all");
    expect(input.invoices[0].id).toBe("clear");
  });
  it("distinguishes empty and all-failed from complete", () => {
    const input = batch();
    input.invoices = [];
    input.progress = { total: 0, ready: 0, manual_review: 0, failed: 0 };
    input.status = "CREATED";
    expect(batchPresentation(input)).toMatchObject({ phase: "empty", terminal: false });
    input.invoices = [invoice("failed", "FAILED")];
    input.progress = { total: 1, ready: 0, manual_review: 0, failed: 1 };
    input.status = "FAILED";
    expect(batchPresentation(input)).toMatchObject({ phase: "failed", terminal: true, clear: 0 });
  });
});

describe("batch response validation", () => {
  it("accepts the backend lifecycle and optional retry fields", () => expect(decodeBatch(batch())).toEqual(batch()));
  it.each(["count", "duplicate", "status", "retryable", "unknown-count", "state"] as const)("rejects inconsistent %s", mode => {
    const value = batch();
    if (mode === "count") value.progress.total = 7;
    if (mode === "duplicate") value.invoices[1].id = value.invoices[0].id;
    if (mode === "status") value.status = "UNKNOWN" as Batch["status"];
    if (mode === "retryable") value.invoices[0].retryable = true;
    if (mode === "unknown-count") value.vat_at_risk_unquantified_invoice_count = 3;
    if (mode === "state") value.status = "COMPLETED";
    expect(() => decodeBatch(value)).toThrow(ContractError);
  });
});

describe("safe retry", () => {
  it("uses the same invoice resource, reopens processing and invalidates mock report", async () => {
    let now = 0;
    const api = createMockApi(() => now);
    const client = await api.createClient({ display_name: "Example" });
    const { id } = await api.createBatch(client.id);
    await api.loadDemo(id);
    now = 5000;
    const before = await api.getBatch(id);
    const failed = before.invoices.find(item => item.status === "FAILED")!;
    await api.generateReport(id, "en");
    const retry = createRetryController();
    await retry(api, id, failed.id);
    expect(await api.getBatch(id)).toMatchObject({ status: "PROCESSING", progress: { total: 8, failed: 0 } });
    await expect(api.getReport(id, "en")).rejects.toMatchObject({ status: 404 });
    await expect(retry(api, id, failed.id)).rejects.toBeInstanceOf(RetryError);
    now += 1000;
    const after = await api.getBatch(id);
    expect(after.status).toBe("COMPLETED_WITH_REVIEW");
    expect(after.invoices.find(item => item.id === failed.id)?.status).toBe("NEEDS_MANUAL_REVIEW");
    expect(after.vat_at_risk_fils).toBe(before.vat_at_risk_fils);
    expect(after.progress.total).toBe(before.progress.total);
    expect((await api.getInvoice(failed.id)).findings).toEqual([]);
  });
  it("blocks duplicate clicks and uncertain writes; preflight read failure may be tried again", async () => {
    const api = createMockApi();
    const getBatch = vi.spyOn(api, "getBatch").mockResolvedValue(batch());
    const write = vi.spyOn(api, "retryInvoice").mockRejectedValue(new Error("lost reply"));
    const retry = createRetryController();
    getBatch.mockRejectedValueOnce(new Error("offline"));
    await expect(retry(api, "b", "failed")).rejects.toMatchObject({ uncertain: false });
    expect(write).not.toHaveBeenCalled();
    const first = retry(api, "b", "failed");
    const second = retry(api, "b", "failed");
    await Promise.all([expect(first).rejects.toMatchObject({ uncertain: true }), expect(second).rejects.toBeInstanceOf(RetryError)]);
    await expect(retry(api, "b", "failed")).rejects.toBeInstanceOf(RetryError);
    expect(write).toHaveBeenCalledTimes(1);
    await expect(retry(api, "b", "review")).rejects.toBeInstanceOf(RetryError);
    expect(write).toHaveBeenCalledTimes(1);
  });
  it("encodes the same resource retry route and makes only one POST", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    await createHttpApi("https://example.invalid/api/v1", fetcher).retryInvoice("id/one");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("https://example.invalid/api/v1/invoices/id%2Fone/retry", expect.objectContaining({ method: "POST" }));
  });
});


it("does not replay a write after an acknowledgement with unchanged failed state", async () => {
  const api = createMockApi();
  vi.spyOn(api, "getBatch").mockResolvedValue(batch());
  const write = vi.spyOn(api, "retryInvoice").mockResolvedValue(undefined);
  const retry = createRetryController();
  await expect(retry(api, "b", "failed")).rejects.toMatchObject({ uncertain: true });
  await expect(retry(api, "b", "failed")).rejects.toMatchObject({ uncertain: true });
  expect(write).toHaveBeenCalledTimes(1);
});

it("rejects a wrong batch identity before retry admission", async () => {
  const api = createMockApi();
  vi.spyOn(api, "getBatch").mockResolvedValue({ ...batch(), id: "other" });
  const write = vi.spyOn(api, "retryInvoice");
  await expect(createRetryController()(api, "b", "failed")).rejects.toMatchObject({ uncertain: false });
  expect(write).not.toHaveBeenCalled();
});
