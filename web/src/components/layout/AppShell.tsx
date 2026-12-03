import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}

export function AppShell({ children, header, footer }: AppShellProps) {
  return (
    <div className="saqr-app-shell mx-auto flex w-full flex-1 flex-col bg-background text-foreground">
      {header != null && <header className="saqr-app-header">{header}</header>}
      <main id="main-content" tabIndex={-1} className="saqr-app-main flex min-w-0 flex-1 flex-col outline-none">
        {children}
      </main>
      {footer != null && <footer className="saqr-app-footer">{footer}</footer>}
    </div>
  );
}
