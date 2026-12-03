import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { Saqr } from "@/components/saqr/Saqr";
import { Button } from "@/components/ui/Button";

export default function Home() {
  return (
    <AppShell header={<><SkipLink label="Skip to main content" /><AppHeader /></>}>
      <section className="mx-auto flex w-full max-w-[28rem] flex-col gap-6 pb-2 pt-3 sm:gap-8" aria-labelledby="welcome-title">
        <h1 id="welcome-title" className="text-[clamp(2.25rem,11vw,4rem)] leading-[0.99] font-extrabold tracking-[-0.055em]">
          <span className="block">One wrong digit.</span>{" "}
          <span className="block">Thousands lost.</span>
        </h1>
        <Saqr mood="wave" />
        <p className="text-center text-body font-medium leading-snug text-muted">
          Hi, I&apos;m Saqr. I check your invoices before the tax office does.
        </p>
        <div className="grid gap-2">
          <Button disabled aria-describedby="welcome-availability" className="w-full justify-between !opacity-100">
            Start scanning
            <span aria-hidden="true">→</span>
          </Button>
          <Button disabled aria-describedby="welcome-availability" variant="secondary" className="w-full !border-transparent !bg-transparent !opacity-100">
            Try demo batch
          </Button>
          <p id="welcome-availability" className="text-center text-caption text-muted">
            Coming next: client setup and demo batch.
          </p>
        </div>
      </section>
    </AppShell>
  );
}
