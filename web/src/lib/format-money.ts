import type { Locale } from "./api/contracts";

/** Presentation only. Never compute VAT or risk in the frontend. */
export function formatMoney(fils: number | null, locale: Locale = "en"): string {
  if (fils === null) return "—";
  if (!Number.isSafeInteger(fils) || fils < 0) throw new RangeError("Expected nonnegative integer fils");
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", { style: "currency", currency: "AED", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(fils / 100);
}
