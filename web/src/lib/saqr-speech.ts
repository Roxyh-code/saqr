import type { InvoiceDetail } from "./api/contracts";
import { verifiedSaqrLine } from "./saqr-mood";
import { overlaysForPage } from "./invoice-review";

export function speechLocale(line: string): "ar" | "en" {
  return /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(line) ? "ar" : "en";
}

export function localSpeechVoice(voices: readonly SpeechSynthesisVoice[], language: "ar" | "en"): SpeechSynthesisVoice | undefined {
  const matching = voices.filter(voice => voice.localService && voice.lang.toLowerCase().split(/[-_]/)[0] === language);
  return matching.find(voice => voice.default) ?? matching[0];
}

/** Explicit server finding ID preferred; legacy DTOs require a unique exact text match. */
export function spokenFinding(invoice: InvoiceDetail, line: string): { id: string; page: number } | null {
  if (verifiedSaqrLine(invoice) !== line) return null;
  const reference = invoice.saqr?.finding_id;
  if (reference === null || reference === "") return null;
  const matching = invoice.findings.filter(finding => finding.status === "OPEN"
    && finding.message.trim() === line && (reference === undefined || finding.id === reference));
  // A supplied but stale/invalid ID must not fall back to a different finding.
  if (matching.length !== 1) return null;
  const id = matching[0].id;
  for (const page of invoice.pages ?? []) {
    if (overlaysForPage(invoice, page.page_index).some(entry => entry.finding.id === id)) return { id, page: page.page_index };
  }
  return null;
}
