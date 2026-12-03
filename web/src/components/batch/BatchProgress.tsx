"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { BackHeader } from "@/components/layout/BackHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PrimaryCTALink } from "@/components/ui/PrimaryCTA";
import { Skeleton } from "@/components/ui/Loading";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getBrowserApi } from "@/lib/api";
import { ApiError } from "@/lib/api/http";
import { batchQuery } from "@/lib/api/queries";
import { formatMoney } from "@/lib/format-money";
import type { InvoiceSummary } from "@/lib/api/contracts";

const browserBatch = { getBatch: (id: string, signal?: AbortSignal) => getBrowserApi().getBatch(id, signal) };

function invoiceState(invoice: InvoiceSummary): { tone: StatusTone; label: string; mark: string } {
  if (invoice.status === "FAILED") return { tone: "failed", label: "Failed", mark: "!" };
  if (invoice.status === "NEEDS_MANUAL_REVIEW") return { tone: "review", label: "Needs review", mark: "?" };
  if (invoice.status === "READY") {
    if (invoice.risk_level === "HIGH") return { tone: "high", label: "High", mark: "!" };
    if (invoice.risk_level === "MEDIUM") return { tone: "medium", label: "Medium", mark: "?" };
    if (invoice.risk_level === "CLEAR") return { tone: "clear", label: "Clear", mark: "✓" };
    return { tone: "neutral", label: "Checked", mark: "·" };
  }
  if (invoice.status === "UPLOADED") return { tone: "neutral", label: "Waiting", mark: "·" };
  return { tone: "processing", label: "Checking", mark: "·" };
}

export function InvoiceStatusRow({ invoice, index }: { invoice: InvoiceSummary; index: number }) {
  const state = invoiceState(invoice);
  return (
    <Card className="flex min-w-0 items-center gap-3 !p-3">
      <div aria-hidden="true" className="relative flex h-[52px] w-[46px] shrink-0 flex-col justify-center gap-1 rounded-icon bg-background px-2">
        <span className="h-0.5 rounded-pill bg-border" />
        <span className="h-0.5 rounded-pill bg-border" />
        <span className="h-0.5 w-2/3 rounded-pill bg-border" />
        <span className="absolute bottom-0 end-0 grid size-5 place-items-center rounded-pill border-2 border-surface bg-foreground text-label text-primary-foreground">{state.mark}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="break-words text-row font-bold">{invoice.invoice_number ?? "Invoice " + (index + 1)}</p>
      </div>
      <StatusBadge tone={state.tone} label={state.label} />
    </Card>
  );
}

export function BatchProgress() {
  const params = useParams<{ batchId: string }>();
  const isDemo = useSearchParams().get("demo") === "1";
  const query = useQuery(batchQuery(browserBatch, params.batchId));
  const batch = query.data;
  const missing = query.error instanceof ApiError && query.error.status === 404;
  const processed = batch ? batch.progress.ready + batch.progress.manual_review + batch.progress.failed : 0;
  const complete = batch?.status === "COMPLETED";
  const attention = batch ? batch.progress.manual_review + batch.progress.failed + batch.invoices.filter(invoice => invoice.status === "READY" && (invoice.risk_level === "HIGH" || invoice.risk_level === "MEDIUM")).length : 0;
  return (
    <AppShell
      header={<><SkipLink label="Skip to main content" /><BackHeader href="/" backLabel="Back to welcome" title="Saqr." eyebrow={isDemo ? "Demo batch" : "Invoice batch"} /></>}
      footer={missing ? <PrimaryCTALink href="/">Back to home</PrimaryCTALink> : undefined}
    >
      <section aria-labelledby="batch-title" className="grid min-w-0 content-start gap-5">
        <h1 id="batch-title" className="text-page font-extrabold tracking-[-0.03em]">Batch progress</h1>
        {query.isPending && <Card role="status" className="grid gap-3"><p className="text-support text-muted">Loading invoices…</p><Skeleton className="h-32" /><Skeleton className="h-16" /></Card>}
        {query.isError && (
          <Card role="alert" className="grid gap-3">
            <p className="text-row font-bold text-risk-high">{missing ? "Batch is no longer available." : "Couldn’t load the batch."}</p>
            {!missing && <Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry</Button>}
          </Card>
        )}
        {batch && !query.isError && (
          <>
            <div className="grid min-w-0 gap-3">
              <div className="grid min-h-[168px] min-w-0 content-start gap-3 rounded-tile bg-foreground p-5 text-primary-foreground">
                <p className="text-support font-bold text-accent-soft">{complete ? "VAT at risk" : "VAT at risk so far"}</p>
                <p className="break-words text-metric font-extrabold tabular-nums">{formatMoney(batch.vat_at_risk_fils)}</p>
                <p role="status" className="w-fit rounded-pill bg-white/10 px-3 py-2 text-label font-bold">{complete ? "Processing complete" : batch.progress.total === 0 ? "No invoices" : "Checking invoices"}</p>
              </div>
              <div className="grid min-w-0 grid-cols-2 gap-3">
                <Card className="grid content-start gap-2">
                  <p className="text-number font-extrabold tabular-nums">{processed}/{batch.progress.total}</p>
                  <ProgressBar label="Processed" value={processed} max={batch.progress.total} />
                </Card>
                <Card className="grid content-start gap-2">
                  <p className="text-number font-extrabold tabular-nums">{attention}</p>
                  <p className="text-support font-semibold text-muted">Need attention</p>
                </Card>
              </div>
            </div>
            <section aria-labelledby="invoice-list-title" className="grid min-w-0 gap-3">
              <h2 id="invoice-list-title" className="text-title font-extrabold">Invoices</h2>
              {batch.invoices.length ? <div className="grid min-w-0 gap-2.5">{batch.invoices.map((invoice, index) => <InvoiceStatusRow key={invoice.id} invoice={invoice} index={index} />)}</div> : <Card><p className="text-support text-muted">No invoices in this batch.</p></Card>}
            </section>
          </>
        )}
      </section>
    </AppShell>
  );
}
