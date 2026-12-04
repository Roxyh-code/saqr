"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";
import { getBrowserApi } from "@/lib/api";

export function OpenCamera({ clientId, onOpeningChange }: { clientId?: string; onOpeningChange: (opening: boolean) => void }) {
  const router = useRouter();
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const mutation = useMutation({
    mutationFn: async (id: string) => {
      const batch = await getBrowserApi().createBatch(id);
      if (!batch.id.trim()) throw new Error("Invalid batch ID");
      return batch.id;
    },
    retry: false,
  });

  async function open() {
    if (!clientId || locked.current) return;
    locked.current = true;
    onOpeningChange(true);
    try {
      const id = await mutation.mutateAsync(clientId);
      if (mounted.current) router.push("/batches/" + encodeURIComponent(id) + "/scan");
    } catch {
      // An uncertain create may already have succeeded; do not automatically replay it.
      if (mounted.current) onOpeningChange(false);
    }
  }

  return (
    <div className="grid gap-2">
      <PrimaryCTA disabled={!clientId || mutation.isPending || mutation.isSuccess || mutation.isError} onClick={() => void open()}>
        {mutation.isPending || mutation.isSuccess ? "Opening camera…" : "Open camera"}
      </PrimaryCTA>
      {mutation.isError && <p role="alert" className="text-support text-risk-high">Couldn&apos;t confirm the batch. Return to home and choose a client again.</p>}
    </div>
  );
}
