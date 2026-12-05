import type { Batch, InvoiceDetail } from "./api/contracts";
import { isTerminal } from "./api/queries";

export type SaqrMood = "calm" | "thinking" | "suspicious" | "alarmed" | "talking" | "blink" | "celebrate" | "wave";

/** Presentation only: never infer clearance from a zero monetary total. */
export function batchMood(batch: Batch): SaqrMood {
  const ready = batch.invoices.filter(invoice => invoice.status === "READY");
  if (ready.some(invoice => invoice.risk_level === "HIGH")) return "alarmed";
  if (ready.some(invoice => invoice.risk_level === "MEDIUM")) return "suspicious";
  if (batch.invoices.some(invoice => !isTerminal(invoice.status))) return "thinking";
  if (batch.status === "COMPLETED" && batch.invoices.length > 0 && ready.length === batch.invoices.length
    && ready.every(invoice => invoice.risk_level === null || invoice.risk_level === "CLEAR")) return "celebrate";
  return "calm";
}

export function invoiceMood(invoice: InvoiceDetail): SaqrMood {
  if (!isTerminal(invoice.status)) return "thinking";
  if (invoice.status !== "READY" && invoice.status !== "NEEDS_MANUAL_REVIEW") return "calm";
  const open = invoice.findings.filter(finding => finding.status === "OPEN"
    && (invoice.status === "READY" || finding.partial_verified === true));
  if (open.some(finding => finding.severity === "HIGH")) return "alarmed";
  if (open.some(finding => finding.severity === "MEDIUM")) return "suspicious";
  return "calm";
}

export function verifiedSaqrLine(invoice: InvoiceDetail): string | null {
  if (invoice.saqr?.line_verified !== true) return null;
  const line = invoice.saqr.line.trim();
  if (invoice.status === "READY") return line || null;
  if (invoice.status === "NEEDS_MANUAL_REVIEW" && invoice.findings.some(f => f.partial_verified === true && f.status === "OPEN" && f.message.trim() === line)) return line || null;
  return null;
}
