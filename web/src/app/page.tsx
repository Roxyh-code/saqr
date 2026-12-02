import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";

export default function Home() {
  return (
    <AppShell header={<AppHeader />}>
      <section className="grid gap-3 py-12">
        <h1 className="text-display font-bold">Saqr</h1>
        <p className="text-body text-muted">Invoice review for UAE businesses.</p>
        <p className="text-caption text-muted">The product experience is under development.</p>
      </section>
    </AppShell>
  );
}
