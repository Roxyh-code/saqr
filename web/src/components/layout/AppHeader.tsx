import type { ReactNode } from "react";

export function AppHeader({ actions }: { actions?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <span className="text-title font-bold tracking-tight">Saqr.</span>
      {actions != null && <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
    </div>
  );
}
