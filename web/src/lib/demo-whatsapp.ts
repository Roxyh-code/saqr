import type { Client, ClientReport, Locale } from "./api/contracts";

// Exact allowlist of the two fixed synthetic findings in mock.ts.
// If fixtures change, fail closed until this rehearsal template is reviewed.
const sample = {
  en: {
    warning: "Synthetic demo summary only. Do not send this report.",
    heading: "SAQR DEMO — synthetic test message only. Not a real client report.",
    summary: "2 invoices from 2 suppliers need follow-up. Please review the check results.",
  },
  ar: {
    warning: "مثال تجريبي فقط. لا ترسل هذا التقرير.",
    heading: "تجربة صقر — رسالة اختبار ببيانات اصطناعية فقط، وليست تقرير عميل حقيقي.",
    summary: "عدد الفواتير التي تتطلب متابعة: 2. عدد الموردين: 2. يرجى مراجعة نتائج الفحص.",
  },
} as const;

export function demoWhatsAppMessage(report: ClientReport, client: Client, mode: string | undefined, demo: boolean): string | null {
  if (mode !== "mock" || !demo || report.is_demo !== true || !report.client_id || report.client_id !== client.id) return null;
  const fixture = sample[report.language];
  if (!fixture || report.body !== [fixture.warning, fixture.summary].join("\n\n")) return null;
  if (report.supplier_notes.length !== 2 || report.supplier_notes[0].supplier_key !== "synthetic-1" || report.supplier_notes[1].supplier_key !== "synthetic-2") return null;
  // Construct only from the fixed allowlist; never use report body, customer or uploaded data in the outgoing URL.
  return [fixture.heading, fixture.summary].join("\n\n");
}

export function normalizeTestPhone(input: string): string | null {
  const phone = input.trim().replace(/[ ()-]/g, "");
  return /^\+[1-9]\d{6,14}$/.test(phone) ? phone : null;
}

export function demoWhatsAppUrl(locale: Locale, phone: string, confirmed: boolean): string | null {
  const normalized = normalizeTestPhone(phone);
  if (!normalized || !confirmed) return null;
  const fixture = sample[locale];
  if (!fixture) return null;
  const message = [fixture.heading, fixture.summary].join("\n\n");
  return "https://wa.me/" + normalized.slice(1) + "?text=" + encodeURIComponent(message);
}
