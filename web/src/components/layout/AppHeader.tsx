import type { ReactNode } from "react";

export function AppHeader({ actions }: { actions?: ReactNode }) {
  return (
    <div className="flex min-h-[var(--saqr-touch-target)] min-w-0 items-center justify-between gap-3">
      <span className="text-wordmark font-extrabold tracking-[-0.03em]">Saqr<span className="text-brand-mark">.</span></span>
      {actions != null && <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
    </div>
  );
}
