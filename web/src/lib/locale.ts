import type { Locale } from "./api/contracts";

export function localeDirection(locale: Locale): "ltr" | "rtl" { return locale === "ar" ? "rtl" : "ltr"; }
export function localeTag(locale: Locale): string { return locale === "ar" ? "ar-AE" : "en-AE"; }
