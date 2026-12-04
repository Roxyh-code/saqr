import type { InvoiceDetail, InvoiceSummary, Finding } from "./contracts";

// Synthetic scenario fixtures only; not a tax evaluation set.
export const demoCases = [
  { number: "DEMO-001", risk: "CLEAR", vat: 25000 },
  { number: "DEMO-002", risk: "HIGH", vat: 50000 },
  { number: "DEMO-003", risk: "MEDIUM", vat: 75000 },
  { number: "DEMO-004", risk: "CLEAR", vat: 10000 },
  { number: "DEMO-005", risk: "CLEAR", vat: 20000 },
  { number: "DEMO-006", risk: null, vat: null },
  { number: "DEMO-007", risk: null, vat: null },
  { number: "DEMO-008", risk: "CLEAR", vat: 35000 },
] as const;

export function makeDemoInvoice(id: string, index: number): { summary: InvoiceSummary; detail: InvoiceDetail } {
  const scenario = demoCases[index];
  if (!scenario) throw new RangeError("Unknown demo scenario");
  const status = index === 5 ? "NEEDS_MANUAL_REVIEW" : index === 6 ? "FAILED" : "READY";
  const findings: Finding[] = scenario.risk === "HIGH" || scenario.risk === "MEDIUM" ? [{
    id: id + "-finding", rule_id: scenario.risk === "HIGH" ? "R1_REQUIRED_DETAILS" : "R4_POSSIBLE_DUPLICATE",
    severity: scenario.risk, status: "OPEN", field_key: scenario.risk === "HIGH" ? "supplier.trn" : null,
    message: scenario.risk === "HIGH" ? "Synthetic example: supplier details require review." : "Synthetic example: possible duplicate requires review.", boxes: [],
  }] : [];
  const summary: InvoiceSummary = { id, invoice_number: scenario.number, status, risk_level: scenario.risk === "CLEAR" ? null : scenario.risk, input_vat_fils: scenario.vat, ...(status === "FAILED" ? { retryable: true } : {}) };
  return { summary, detail: { id, status, extraction: null, findings, saqr: status !== "READY" ? null : { mood: scenario.risk === "HIGH" ? "alarmed" : scenario.risk === "MEDIUM" ? "suspicious" : "calm", line: findings[0]?.message ?? "Synthetic example: no review flags.", line_verified: true } } };
}
