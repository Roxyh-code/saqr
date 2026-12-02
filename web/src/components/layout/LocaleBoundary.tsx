import type { ReactNode } from "react";

export type UiLocale = "en" | "ar";

export function LocaleBoundary({ locale, children }: { locale: UiLocale; children: ReactNode }) {
  return <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="min-w-0">{children}</div>;
}
