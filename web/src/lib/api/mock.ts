import { MAX_BATCH_INVOICES, type Batch, type Client, type ClientReport, type InvoiceDetail, type InvoiceSummary, type Locale, type SaqrApi } from "./contracts";
import { ApiError } from "./http";
import { demoCases, makeDemoInvoice } from "./fixtures";

type RecordItem = { summary: InvoiceSummary; detail: InvoiceDetail; readyAt: number };
function mockId(kind: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return "mock-" + kind + "-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

type MockBatch = { clientId: string; items: RecordItem[]; reports: Map<Locale, ClientReport> };

export function createMockApi(now = Date.now): SaqrApi {
  // Clearly synthetic records; stable IDs permit seed selection after a mock reload.
  const clients = new Map<string, Client>([
    ["mock-seed-3", { id: "mock-seed-3", display_name: "Example Pearl Services" }],
    ["mock-seed-2", { id: "mock-seed-2", display_name: "Example Desert Consulting" }],
    ["mock-seed-1", { id: "mock-seed-1", display_name: "Example Al Noor Trading" }],
  ]);
  const batches = new Map<string, MockBatch>();
  let sequence = 0;
  const next = (kind: string) => "mock-" + kind + "-" + ++sequence;
  const get = (id: string) => { const b = batches.get(id); if (!b) throw new ApiError("BATCH_NOT_FOUND", 404); return b; };
  const check = (signal?: AbortSignal) => signal?.throwIfAborted();
  const visible = (item: RecordItem): InvoiceSummary => now() >= item.readyAt ? { ...item.summary } : { id: item.summary.id, invoice_number: null, status: "EXTRACTING", risk_level: null, input_vat_fils: null };
  const summary = (id: string): Batch => {
    const b = get(id);
    const invoices = b.items.map(visible);
    const ready = invoices.filter(i => i.status === "READY").length;
    const manual_review = invoices.filter(i => i.status === "NEEDS_MANUAL_REVIEW").length;
    const failed = invoices.filter(i => i.status === "FAILED").length;
    return { id, status: invoices.length === 0 ? "CREATED" : ready + manual_review + failed < invoices.length ? "PROCESSING" : failed === invoices.length ? "FAILED" : ready === invoices.length ? "COMPLETED" : "COMPLETED_WITH_REVIEW", currency: "AED", progress: { total: invoices.length, ready, manual_review, failed }, vat_at_risk_fils: invoices.filter(i => i.status === "READY" && (i.risk_level === "HIGH" || i.risk_level === "MEDIUM")).reduce((sum, i) => sum + (i.input_vat_fils ?? 0), 0), vat_at_risk_unquantified_invoice_count: invoices.filter(i => i.status === "READY" && (i.risk_level === "HIGH" || i.risk_level === "MEDIUM") && i.input_vat_fils === null).length, invoices };
  };
  return {
    async listClients(signal) { check(signal); return [...clients.values()].reverse().map(client => ({ ...client })); },
    async createClient(input, signal) { check(signal); if (!input.display_name.trim()) throw new ApiError("CLIENT_NAME_REQUIRED", 400); const id = mockId("client"); const c = { ...input, display_name: input.display_name.trim(), id }; clients.set(c.id, c); return { ...c }; },
    async createBatch(clientId, signal) { check(signal); if (!clients.has(clientId)) throw new ApiError("CLIENT_NOT_FOUND", 404); const id = mockId("batch"); batches.set(id, { clientId, items: [], reports: new Map() }); return { id }; },
    async loadDemo(id, signal) { check(signal); const b = get(id); if (b.items.length) throw new ApiError("BATCH_NOT_EMPTY", 409); b.items = demoCases.map((_, i) => ({ ...makeDemoInvoice(next("invoice"), i), readyAt: now() + (i + 1) * 600 })); },
    async upload(id, files, signal) {
      check(signal); const b = get(id);
      if (!files.length || b.items.length + files.length > MAX_BATCH_INVOICES) throw new ApiError("UPLOAD_COUNT_INVALID", 400);
      if (files.some(f => !f.type.startsWith("image/") && f.type !== "application/pdf")) throw new ApiError("UPLOAD_TYPE_NOT_ALLOWED", 400);
      // No OCR in mock mode: user uploads always end in manual review, never fake tax findings.
      const items: RecordItem[] = files.map(() => {
        const invoiceId = next("invoice");
        return { readyAt: now() + 600, summary: { id: invoiceId, invoice_number: null, status: "NEEDS_MANUAL_REVIEW", risk_level: null, input_vat_fils: null }, detail: { id: invoiceId, status: "NEEDS_MANUAL_REVIEW", extraction: null, findings: [], saqr: null } };
      });
      b.items.push(...items); b.reports.clear();
      return { batch_id: id, accepted: items.length, invoices: items.map(i => ({ id: i.summary.id, status: "UPLOADED" })) };
    },
    async getBatch(id, signal) { check(signal); return summary(id); },
    async retryInvoice(id, signal) {
      check(signal);
      for (const b of batches.values()) {
        const item = b.items.find(i => i.summary.id === id);
        if (!item) continue;
        if (visible(item).status !== "FAILED" || item.summary.retryable !== true) throw new ApiError("INVOICE_NOT_RETRYABLE", 409);
        // Synthetic technical recovery only: no OCR or tax clearance is invented.
        item.summary = { ...item.summary, status: "NEEDS_MANUAL_REVIEW", risk_level: null, input_vat_fils: null, retryable: false };
        item.detail = { id, status: "NEEDS_MANUAL_REVIEW", extraction: null, findings: [], saqr: null };
        item.readyAt = now() + 600;
        b.reports.clear();
        return;
      }
      throw new ApiError("INVOICE_NOT_FOUND", 404);
    },
    async getInvoice(id, signal) { check(signal); for (const b of batches.values()) { const item = b.items.find(i => i.summary.id === id); if (item) return now() >= item.readyAt ? structuredClone(item.detail) : { id, status: "EXTRACTING", extraction: null, findings: [], saqr: null }; } throw new ApiError("INVOICE_NOT_FOUND", 404); },
    async getReport(id, locale, signal) { check(signal); const report = get(id).reports.get(locale); if (!report) throw new ApiError("REPORT_NOT_FOUND", 404); return structuredClone(report); },
    async generateReport(id, locale, signal) {
      check(signal); const b = get(id);
      const state = summary(id);
      if ((state.status !== "COMPLETED" && state.status !== "COMPLETED_WITH_REVIEW") || state.progress.ready === 0) throw new ApiError("BATCH_NOT_COMPLETE", 409);
      const notes = b.items.flatMap(item => item.detail.findings.filter(f => f.rule_id === "R1_REQUIRED_DETAILS").map(f => ({ id: f.id + "-note", supplier_key: "synthetic-supplier", finding_ids: [f.id], body: locale === "ar" ? "مثال تجريبي: يرجى مراجعة بيانات المورد." : "Synthetic example: please review supplier details." })));
      const report: ClientReport = { id: next("report"), batch_id: id, language: locale, status: "DRAFT", body: locale === "ar" ? "ملخص تجريبي فقط. لا ترسل هذا التقرير." : "Synthetic demo summary only. Do not send this report.", supplier_notes: notes };
      b.reports.set(locale, report); return structuredClone(report);
    },
  };
}
