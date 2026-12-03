import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { SaqrStage } from "@/components/saqr/SaqrStage";
import { Button, IconButton } from "@/components/ui/Button";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";

export default function Home() {
  return (
    <AppShell
      header={
        <>
          <SkipLink label="Skip to main content" />
          <AppHeader actions={
            <IconButton variant="text" disabled aria-label="Language: English" aria-describedby="welcome-availability" title="Language switching is not available yet">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
              </svg>
            </IconButton>
          } />
        </>
      }
      footer={
        <div className="grid gap-2">
          <PrimaryCTA disabled aria-describedby="welcome-availability">Start scanning</PrimaryCTA>
          <Button disabled aria-describedby="welcome-availability" variant="text" className="w-full">
            Try demo batch
          </Button>
          <p id="welcome-availability" className="text-center text-caption text-muted">
            Coming next: client setup and demo batch. Language switching is not available yet.
          </p>
        </div>
      }
    >
      <section className="saqr-welcome-hero" aria-labelledby="welcome-title">
        <h1 id="welcome-title" className="saqr-welcome-heading">
          One wrong <em>digit.</em>{" "}<br />Thousands lost.
        </h1>
        <SaqrStage examples />
        <p className="saqr-welcome-caption text-center text-support font-semibold text-muted">
          Hi, I&apos;m Saqr. I check your invoices before the tax office does.
        </p>
      </section>
    </AppShell>
  );
}
