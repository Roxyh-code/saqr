import { MAX_BATCH_INVOICES, pageMimeTypes, type InvoicePage, type Batch, type Client, type ClientReport, type ReportEvent, type InvoiceDetail, type InvoiceSummary, type Locale, type SaqrApi } from "./contracts";
import { ApiError } from "./http";
import { demoCases, demoPageBlob, makeDemoInvoice, demoSupplierName } from "./fixtures";

type RecordItem = { summary: InvoiceSummary; detail: InvoiceDetail; readyAt: number; demoIndex?: number; file?: File };
// Only already-prepared raster uploads may be previewed in the mock session.
async function uploadedPage(file: File): Promise<InvoicePage[]> {
  const mime = pageMimeTypes.find(type => type === file.type);
  if (!mime || file.size > 20 * 1024 * 1024) return [];
  function dimensions(width: number, height: number): InvoicePage[] {
    return mime && width > 0 && height > 0 && width * height <= 50_000_000
      ? [{ page_index: 0, width_px: width, height_px: height, mime_type: mime }] : [];
  }
  if (typeof createImageBitmap === "function") {
    try {
      const image = await createImageBitmap(file);
      try { return dimensions(image.width, image.height); } finally { image.close(); }
    } catch { /* Browser image fallback for supported device formats. */ }
  }
  if (typeof Image === "undefined" || typeof Image.prototype.decode !== "function" || typeof URL.createObjectURL !== "function") return [];
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return dimensions(image.naturalWidth, image.naturalHeight);
  } catch { return []; } finally { URL.revokeObjectURL(url); }
}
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
  const reportEvents = new Map<string, ReportEvent>();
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
    return { id, client_id: b.clientId, status: invoices.length === 0 ? "CREATED" : ready + manual_review + failed < invoices.length ? "PROCESSING" : failed === invoices.length ? "FAILED" : ready === invoices.length ? "COMPLETED" : "COMPLETED_WITH_REVIEW", currency: "AED", progress: { total: invoices.length, ready, manual_review, failed }, vat_at_risk_fils: invoices.filter(i => i.status === "READY" && (i.risk_level === "HIGH" || i.risk_level === "MEDIUM")).reduce((sum, i) => sum + (i.input_vat_fils ?? 0), 0), vat_at_risk_unquantified_invoice_count: invoices.filter(i => i.status === "READY" && (i.risk_level === "HIGH" || i.risk_level === "MEDIUM") && i.input_vat_fils === null).length, invoices };
  };
  return {
    async listClients(signal) { check(signal); return [...clients.values()].reverse().map(client => ({ ...client })); },
    async createClient(input, signal) { check(signal); if (!input.display_name.trim()) throw new ApiError("CLIENT_NAME_REQUIRED", 400); const id = mockId("client"); const c = { ...input, display_name: input.display_name.trim(), id }; clients.set(c.id, c); return { ...c }; },
    async createBatch(clientId, signal) { check(signal); if (!clients.has(clientId)) throw new ApiError("CLIENT_NOT_FOUND", 404); const id = mockId("batch"); batches.set(id, { clientId, items: [], reports: new Map() }); return { id }; },
    async loadDemo(id, signal) { check(signal); const b = get(id); if (b.items.length) throw new ApiError("BATCH_NOT_EMPTY", 409); b.items = demoCases.map((_, i) => ({ ...makeDemoInvoice(next("invoice"), i), demoIndex: i, readyAt: now() + (i + 1) * 600 })); },
    async upload(id, files, signal) {
      check(signal); const b = get(id);
      if (!files.length || b.items.length + files.length > MAX_BATCH_INVOICES) throw new ApiError("UPLOAD_COUNT_INVALID", 400);
      if (files.some(f => !f.type.startsWith("image/") && f.type !== "application/pdf")) throw new ApiError("UPLOAD_TYPE_NOT_ALLOWED", 400);
      // No OCR in mock mode: user uploads always end in manual review, never fake tax findings.
      const items: RecordItem[] = [];
      for (const file of files) {
        check(signal);
        const invoiceId = next("invoice");
        const pages = await uploadedPage(file);
        items.push({ file: pages.length ? file : undefined, readyAt: now() + 600, summary: { id: invoiceId, invoice_number: null, status: "NEEDS_MANUAL_REVIEW", risk_level: null, input_vat_fils: null }, detail: { id: invoiceId, status: "NEEDS_MANUAL_REVIEW", extraction: null, findings: [], saqr: null, pages } });
      }
      check(signal);
      if (b.items.length + items.length > MAX_BATCH_INVOICES) throw new ApiError("UPLOAD_COUNT_INVALID", 400);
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
        item.detail = { ...item.detail, status: "NEEDS_MANUAL_REVIEW", extraction: null, findings: [], saqr: null };
        item.readyAt = now() + 600;
        b.reports.clear();
        return;
      }
      throw new ApiError("INVOICE_NOT_FOUND", 404);
    },
    async getInvoice(id, signal) {
      check(signal);
      for (const [batchId, b] of batches) {
        const item = b.items.find(i => i.summary.id === id);
        if (item) return now() >= item.readyAt
          ? { ...structuredClone(item.detail), batch_id: batchId }
          : { id, batch_id: batchId, status: "EXTRACTING", extraction: null, findings: [], saqr: null, pages: [] };
      }
      throw new ApiError("INVOICE_NOT_FOUND", 404);
    },
    async getInvoicePage(id, index, signal) {
      check(signal);
      for (const b of batches.values()) {
        const item = b.items.find(i => i.summary.id === id);
        if (!item) continue;
        if (now() < item.readyAt || !item.detail.pages?.some(page => page.page_index === index)) break;
        const blob = item.demoIndex !== undefined ? await demoPageBlob(item.demoIndex, index) : item.file;
        check(signal);
        if (blob) return blob;
        break;
      }
      throw new ApiError("PAGE_UNAVAILABLE", 404);
    },
    async getReport(id, locale, signal) { check(signal); const report = get(id).reports.get(locale); if (!report) throw new ApiError("REPORT_NOT_FOUND", 404); return structuredClone(report); },
    async generateReport(id, locale, signal) {
      check(signal); const b = get(id);
      const state = summary(id);
      if ((state.status !== "COMPLETED" && state.status !== "COMPLETED_WITH_REVIEW") || state.progress.ready === 0) throw new ApiError("BATCH_NOT_COMPLETE", 409);
      // Only fixed synthetic fixture outcomes are eligible; user uploads never produce notes.
      const notes: ClientReport["supplier_notes"] = b.items.flatMap(item => {
        if ((item.demoIndex !== 1 && item.demoIndex !== 2) || visible(item).status !== "READY") return [];
        const f = item.detail.findings.find(finding => finding.status === "OPEN");
        if (!f) return [];
        const name = demoSupplierName(item.demoIndex);
        const issue = item.demoIndex === 1
          ? (locale === "ar" ? "رقم التسجيل الضريبي للمورد مفقود" : "Missing supplier TRN")
          : (locale === "ar" ? "اختلاف مبلغ ضريبة القيمة المضافة" : "VAT amount mismatch");
        const request = item.demoIndex === 1
          ? (locale === "ar" ? "يرجى تقديم فاتورة مصححة تتضمن بيانات المورد." : "Please provide a corrected invoice with supplier details.")
          : (locale === "ar" ? "يرجى تقديم فاتورة مصححة لمبلغ الضريبة." : "Please provide a corrected invoice for the VAT discrepancy.");
        return [{ id: f.id + "-note", supplier_key: "synthetic-" + item.demoIndex,
          finding_ids: [f.id], body: item.summary.invoice_number + ": " + request,
          follow_up: { supplier_name: name, invoice_ids: [item.summary.id], severity: f.severity, issues: [issue] } }];
      });
      const warning = locale === "ar" ? "مثال تجريبي فقط. لا ترسل هذا التقرير." : "Synthetic demo summary only. Do not send this report.";
      const invoiceCount = new Set(notes.flatMap(note => note.follow_up?.invoice_ids ?? [])).size;
      const supplierCount = new Set(notes.map(note => note.supplier_key)).size;
      const clientSummary = locale === "ar"
        ? `عدد الفواتير التي تتطلب متابعة: ${invoiceCount}. عدد الموردين: ${supplierCount}. يرجى مراجعة نتائج الفحص.`
        : `${invoiceCount} ${invoiceCount === 1 ? "invoice" : "invoices"} from ${supplierCount} ${supplierCount === 1 ? "supplier" : "suppliers"} need follow-up. Please review the check results.`;
      const report: ClientReport = { id: next("report"), batch_id: id, client_id: b.clientId, is_demo: true,
        language: locale, status: "DRAFT",
        body: [warning, clientSummary].join("\n\n"), supplier_notes: notes };
      const existing = b.reports.get(locale);
      if (existing) return structuredClone(existing);
      b.reports.set(locale, report); return structuredClone(report);
    },
    async recordReportEvent(id, type, key, signal) {
      check(signal);
      const report = [...batches.values()].flatMap(b => [...b.reports.values()]).find(r => r.id === id);
      if (!report) throw new ApiError("REPORT_NOT_FOUND", 404);
      if (!key.trim()) throw new ApiError("IDEMPOTENCY_KEY_REQUIRED", 400);
      const scope = JSON.stringify([id, key]);
      const existing = reportEvents.get(scope);
      if (existing) {
        if (existing.event_type !== type) throw new ApiError("IDEMPOTENCY_KEY_REUSED", 409);
        return { ...existing, status: report.status === "COPIED" ? "COPIED" : "OPENED", replayed: true };
      }
      report.status = report.status === "COPIED" || type === "COPIED" ? "COPIED" : "OPENED";
      const event: ReportEvent = { report_id: id, event_id: next("event"), event_type: type, status: report.status,
        recorded_at: new Date(now()).toISOString(), replayed: false };
      reportEvents.set(scope, event);
      return { ...event };
    },
  };
}
