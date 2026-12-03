"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { BackHeader } from "@/components/layout/BackHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { TextField } from "@/components/ui/TextField";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";
import { Card } from "@/components/ui/Card";
import { getBrowserApi } from "@/lib/api";
import { queryKeys } from "@/lib/api/queries";
import type { Client, ClientInput } from "@/lib/api/contracts";

const FORM_ID = "new-client-form";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function NewClientForm() {
  const router = useRouter();
  const cache = useQueryClient();
  const saving = useRef(false);
  const [nameError, setNameError] = useState("");
  const mutation = useMutation({ mutationFn: (input: ClientInput) => getBrowserApi().createClient(input), retry: false });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || mutation.isPending || mutation.isError || mutation.isSuccess) return;
    const form = new FormData(event.currentTarget);
    const display_name = field(form, "display_name");
    if (!display_name) {
      setNameError("Enter a client name.");
      return;
    }
    setNameError("");
    saving.current = true;
    try {
      const created = await mutation.mutateAsync({
        display_name,
        contact_name: field(form, "contact_name") || null,
        contact_whatsapp: field(form, "contact_whatsapp") || null,
        contact_email: field(form, "contact_email") || null,
      });
      cache.setQueryData<Client[]>(queryKeys.clients(), previous => [created, ...(previous ?? []).filter(client => client.id !== created.id)]);
      void cache.invalidateQueries({ queryKey: queryKeys.clients() });
      router.replace("/clients?client=" + encodeURIComponent(created.id));
    } catch {
      // An uncertain network outcome may already have created a client. Do not retry blindly.
    } finally {
      saving.current = false;
    }
  }

  const locked = mutation.isPending || mutation.isSuccess || mutation.isError;
  return (
    <AppShell
      header={<><SkipLink label="Skip to main content" /><BackHeader href="/clients" backLabel="Back to clients" title="Saqr." eyebrow="Client setup" /></>}
      footer={<PrimaryCTA type="submit" form={FORM_ID} disabled={locked}>{mutation.isPending || mutation.isSuccess ? "Saving…" : "Save client"}</PrimaryCTA>}
    >
      <section aria-labelledby="new-client-title" className="grid min-w-0 content-start gap-6">
        <div className="grid gap-2">
          <h1 id="new-client-title" className="text-page font-extrabold tracking-[-0.03em]">New client</h1>
          <p className="text-support text-muted">Add a client and their finance contact.</p>
        </div>
        {process.env.NEXT_PUBLIC_API_MODE === "mock" && <p className="rounded-control bg-surface-accent p-3 text-support font-semibold">Mock mode · Use synthetic details only.</p>}
        <form id={FORM_ID} onSubmit={event => void submit(event)} className="grid min-w-0 gap-6">
          <TextField id="client-name" name="display_name" label="Client name" required autoComplete="organization" placeholder="Company name" disabled={locked} error={nameError || undefined} onChange={() => setNameError("")} />
          <section aria-labelledby="contact-title" className="grid min-w-0 gap-4">
            <div className="grid gap-2">
              <h2 id="contact-title" className="text-title font-extrabold">Finance contact</h2>
              <p className="text-support text-muted">Optional for now. Reports go to this client contact, not the supplier.</p>
            </div>
            <TextField id="contact-name" name="contact_name" label="Finance contact (optional)" autoComplete="name" disabled={locked} />
            <TextField id="contact-whatsapp" name="contact_whatsapp" label="WhatsApp (optional)" type="tel" autoComplete="tel" disabled={locked} />
            <TextField id="contact-email" name="contact_email" label="Email (optional)" type="email" autoComplete="email" disabled={locked} />
          </section>
        </form>
        {mutation.isError && <Card role="alert" className="grid gap-2"><p className="text-row font-bold text-risk-high">Client save could not be confirmed.</p><p className="text-support text-muted">Go back and check the client list before trying again to avoid creating a duplicate.</p></Card>}
      </section>
    </AppShell>
  );
}
