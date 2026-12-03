"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { getBrowserApi } from "@/lib/api";
import { createDemoStarter, DemoStartError } from "@/lib/api/demo-entry";
import { queryKeys } from "@/lib/api/queries";

const startDemo = createDemoStarter();

export function DemoEntry() {
  const router = useRouter();
  const cache = useQueryClient();
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const mutation = useMutation({
    mutationFn: () => startDemo(getBrowserApi()),
    retry: false,
  });

  async function start() {
    if (locked.current) return;
    locked.current = true;
    try {
      const id = await mutation.mutateAsync();
      if (mounted.current) router.push("/batches/" + encodeURIComponent(id) + "?demo=1");
    } catch {
      // Do not retry an uncertain create/load operation.
    } finally {
      void cache.invalidateQueries({ queryKey: queryKeys.clients() });
    }
  }

  const batchId = mutation.error instanceof DemoStartError ? mutation.error.batchId : undefined;
  return (
    <div className="grid gap-2">
      <Button variant="text" className="w-full" disabled={mutation.isPending || mutation.isSuccess || mutation.isError} onClick={() => void start()}>
        {mutation.isPending || mutation.isSuccess ? "Opening demo…" : "Try demo batch"}
      </Button>
      {mutation.isError && (
        <div role="alert" className="grid gap-2 text-center text-support text-risk-high">
          <p>Couldn&apos;t confirm the demo batch.</p>
          {batchId ? <Link href={"/batches/" + encodeURIComponent(batchId) + "?demo=1"} className="inline-flex min-h-[var(--saqr-touch-target)] items-center justify-center font-bold underline">Open batch</Link> : <p>Check your connection before starting another batch.</p>}
        </div>
      )}
    </div>
  );
}
