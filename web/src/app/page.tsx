import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { Saqr } from "@/components/saqr/Saqr";
import { Button } from "@/components/ui/Button";

export default function Home() {
  return (
    <AppShell
      header={<><SkipLink label="Skip to main content" /><AppHeader /></>}
      footer={
        <div className="grid gap-2">
          <Button disabled aria-describedby="welcome-availability" size="large" layout="spread" className="w-full">
            Start scanning
            <span aria-hidden="true" className="text-xl">→</span>
          </Button>
          <Button disabled aria-describedby="welcome-availability" variant="text" className="w-full">
            Try demo batch
          </Button>
          <p id="welcome-availability" className="text-center text-caption text-muted">
            Coming next: client setup and demo batch.
          </p>
        </div>
      }
    >
      <section className="saqr-welcome-hero" aria-labelledby="welcome-title">
        <h1 id="welcome-title" className="saqr-welcome-heading">
          <span className="block">One wrong</span>{" "}
          <span className="block">digit.</span>{" "}
          <span className="block">Thousands</span>{" "}
          <span className="block">lost.</span>
        </h1>
        <div className="saqr-welcome-art">
          <Saqr mood="wave" />
        </div>
        <p className="text-center text-body font-medium leading-snug text-muted">
          Hi, I&apos;m Saqr. I check your invoices before the tax office does.
        </p>
      </section>
    </AppShell>
  );
}
