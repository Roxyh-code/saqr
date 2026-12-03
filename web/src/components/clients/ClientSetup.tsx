"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { BackHeader } from "@/components/layout/BackHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { TextField } from "@/components/ui/TextField";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Loading";
import { Button } from "@/components/ui/Button";
import { OpenCamera } from "@/components/camera/OpenCamera";
import { clientsQuery } from "@/lib/api/queries";
import { getBrowserApi } from "@/lib/api";
import type { Client } from "@/lib/api/contracts";

const browserClients = { listClients: (signal?: AbortSignal) => getBrowserApi().listClients(signal) };

function ClientCard({ client, selected, onSelect, disabled }: { client: Client; selected: boolean; onSelect: () => void; disabled: boolean }) {
  return (
    <label className={`flex min-h-[64px] min-w-0 cursor-pointer items-center gap-3 rounded-card border bg-surface p-4 ${selected ? "border-foreground" : "border-divider"}`}>
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-icon bg-surface-accent text-title font-extrabold">
        {Array.from(client.display_name.trim())[0]?.toUpperCase()}
      </span>
      <span className="min-w-0 flex-1 break-words text-row font-bold">{client.display_name}</span>
      <input type="radio" name="client" value={client.id} aria-label={client.display_name} checked={selected} disabled={disabled} onChange={onSelect} className="size-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" />
    </label>
  );
}

export function ClientSetup() {
  const [opening, setOpening] = useState(false);
  const params = useSearchParams();
  const urlId = params.get("client");
  // Immediate controlled input state; the URL is the recovery/source-of-navigation state.
  const [selection, setSelection] = useState({ urlId, selectedId: urlId });
  if (selection.urlId !== urlId) {
    setSelection({ urlId, selectedId: urlId });
  }
  const selectedId = selection.urlId === urlId ? selection.selectedId : urlId;

  function selectClient(id: string) {
    if (opening) return;
    setSelection({ urlId, selectedId: id });
    const url = new URL(window.location.href);
    url.searchParams.set("client", id);
    // Same-page selection is not a server navigation. Next integrates native history
    // with useSearchParams; the controlled radio updates immediately.
    window.history.replaceState(null, "", url);
  }
  const [search, setSearch] = useState("");
  const query = useQuery(clientsQuery(browserClients));
  const clients = query.data ?? [];
  const selected = query.isSuccess ? clients.find(client => client.id === selectedId) : undefined;
  const visible = clients.filter(client => client.display_name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  return (
    <AppShell
      header={<><SkipLink label="Skip to main content" /><BackHeader href="/" backLabel="Back to welcome" title="Saqr." eyebrow="Client setup" /></>}
      footer={
        <div className="grid gap-2">
          {selected && <p className="break-words text-support font-semibold">Selected: {selected.display_name}</p>}
          <OpenCamera clientId={selected?.id} onOpeningChange={setOpening} />
        </div>
      }
    >
      <section aria-labelledby="choose-title" className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="grid gap-2">
          <h1 id="choose-title" className="text-page font-extrabold tracking-[-0.03em]">Choose client</h1>
          <p className="text-support text-muted">Whose invoices are we checking today?</p>
        </div>
        <TextField id="client-search" label="Client name" placeholder="Search clients" value={search} onChange={event => setSearch(event.target.value)} autoComplete="off" />
        <section aria-labelledby="recent-title" className="grid min-w-0 gap-3">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-1">
            <h2 id="recent-title" className="text-title font-extrabold">Recent clients</h2>
            <Link href="/clients/new" className="inline-flex min-h-[var(--saqr-touch-target)] items-center whitespace-nowrap rounded-control px-2 text-support font-bold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus">Add client</Link>
          </div>
          {query.isPending && <Card role="status" className="grid gap-3"><p className="text-support text-muted">Loading clients…</p><Skeleton className="h-10" /></Card>}
          {query.isError && <Card role="alert" className="grid gap-3"><p className="text-row font-bold text-risk-high">Couldn&apos;t load clients.</p><p className="text-support text-muted">Please try again.</p><Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry</Button></Card>}
          {query.isSuccess && (
            <>
              {selectedId && !selected && <p role="status" className="text-support text-muted">Your selected client is no longer available. Choose a client again.</p>}
              {visible.length === 0 ? <Card><p className="text-support text-muted">{clients.length ? "No matching clients." : "No clients yet. Add a client to get started."}</p></Card> : (
                <fieldset className="grid min-w-0 gap-2.5">
                  <legend className="sr-only">Select a client</legend>
                  {visible.map(client => <ClientCard key={client.id} client={client} selected={selected?.id === client.id} disabled={opening} onSelect={() => selectClient(client.id)} />)}
                </fieldset>
              )}
            </>
          )}
        </section>
        <Card tone="accent"><p className="text-support font-semibold">Up to 20 invoices per batch. Photos or PDFs both work.</p></Card>
      </section>
    </AppShell>
  );
}
