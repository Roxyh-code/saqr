import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { LocaleBoundary } from "@/components/layout/LocaleBoundary";
import { SkipLink } from "@/components/layout/SkipLink";
import { Button, IconButton } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Card } from "@/components/ui/Card";
import { RiskBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton, Spinner } from "@/components/ui/Loading";

export default function ComponentPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <AppShell header={<><SkipLink label="Skip to content" /><AppHeader /></>}>
      <div className="grid gap-6">
        <h1 className="text-display font-bold">Component preview</h1>
        <section aria-labelledby="controls-heading" className="grid gap-3">
          <h2 id="controls-heading" className="text-title font-semibold">Controls</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="whatsapp">WhatsApp</Button>
            <Button disabled>Disabled</Button>
            <IconButton aria-label="Example icon"><span aria-hidden="true">+</span></IconButton>
          </div>
          <TextField id="preview-client" label="Client name" hint="Synthetic example only" placeholder="Example LLC" />
          <TextField id="preview-error" label="Email" type="email" error="Enter a valid email address." defaultValue="invalid" />
        </section>
        <section aria-labelledby="surfaces-heading" className="grid gap-3">
          <h2 id="surfaces-heading" className="text-title font-semibold">Surfaces and status</h2>
          <Card>Default surface</Card>
          <Card tone="accent">Accent surface</Card>
          <div className="flex flex-wrap gap-2">
            <RiskBadge risk="high" label="High risk" />
            <RiskBadge risk="medium" label="Medium risk" />
            <RiskBadge risk="clear" label="Clear" />
            <StatusBadge tone="processing" label="Checking" />
            <StatusBadge tone="neutral" label="Waiting" />
            <StatusBadge tone="failed" label="Failed" />
            <StatusBadge tone="review" label="Needs review" />
          </div>
        </section>
        <section aria-labelledby="loading-heading" className="grid gap-3">
          <h2 id="loading-heading" className="text-title font-semibold">Loading</h2>
          <ProgressBar label="Example progress" value={3} max={8} valueText="3 of 8" />
          <Spinner label="Checking invoice" />
          <Skeleton className="h-12 w-full" />
        </section>
        <section aria-labelledby="rtl-heading" className="grid gap-3">
          <h2 id="rtl-heading" className="text-title font-semibold">RTL example</h2>
          <LocaleBoundary locale="ar">
            <Card tone="accent">
              <div className="grid gap-3">
                <p>مراجعة الفاتورة</p>
                <RiskBadge risk="medium" label="يحتاج إلى مراجعة" />
                <TextField id="preview-ar" label="اسم العميل" />
                <Button>متابعة</Button>
              </div>
            </Card>
          </LocaleBoundary>
        </section>
        <p className="text-caption text-muted">Visual fixture only. No business actions, invoice processing or real customer data.</p>
      </div>
    </AppShell>
  );
}
