import { describe, expect, it } from "vitest";
import { localSpeechVoice, speechLocale, spokenFinding } from "@/lib/saqr-speech";
import { makeDemoInvoice } from "@/lib/api/fixtures";

const voice = (lang: string, localService: boolean, preferred = false): SpeechSynthesisVoice => ({
  lang, localService, default: preferred, name: lang, voiceURI: lang,
});

describe("verified speech", () => {
  it("selects matching local voices only", () => {
    expect(speechLocale("VAT amount mismatch")).toBe("en");
    expect(speechLocale("اختلاف مبلغ الضريبة")).toBe("ar");
    const voices = [voice("en-US", false, true), voice("en-GB", true), voice("ar-AE", true)];
    expect(localSpeechVoice(voices, "en")).toBe(voices[1]);
    expect(localSpeechVoice(voices, "ar")).toBe(voices[2]);
    expect(localSpeechVoice(voices.slice(0, 1), "en")).toBeUndefined();
  });
  it("focuses only a matching verified location", () => {
    const { detail } = makeDemoInvoice("vat", 2);
    const line = detail.saqr!.line;
    expect(spokenFinding(detail, line)).toEqual({ id: detail.findings[0].id, page: 1 });
    expect(spokenFinding(detail, "other")).toBeNull();
    expect(spokenFinding({ ...detail, saqr: null }, line)).toBeNull();
    const missing = makeDemoInvoice("missing", 1).detail;
    expect(spokenFinding(missing, missing.saqr!.line)).toBeNull();
  });
});


it("locates and speaks only explicitly verified partial review findings", () => {
  const { detail } = makeDemoInvoice("partial", 2);
  const review = { ...detail, status: "NEEDS_MANUAL_REVIEW" as const };
  const line = detail.saqr!.line;
  expect(spokenFinding(review, line)).toBeNull();
  const verified = { ...review, findings: review.findings.map(f => ({ ...f, partial_verified: true })) };
  expect(spokenFinding(verified, line)).toEqual({ id: detail.findings[0].id, page: 1 });
});
