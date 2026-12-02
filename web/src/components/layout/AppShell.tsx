import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}

export function AppShell({ children, header, footer }: AppShellProps) {
  return (
    <div className="mx-auto flex min-h-0 w-full flex-1 max-w-screen-md flex-col bg-background text-foreground">
      {header != null && <header className="px-4 py-3 sm:px-6">{header}</header>}
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-4 outline-none sm:px-6">
        {children}
      </main>
      {footer != null && <footer className="px-4 py-3 sm:px-6">{footer}</footer>}
    </div>
  );
}
