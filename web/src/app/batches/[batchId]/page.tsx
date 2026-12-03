import { Suspense } from "react";
import { BatchProgress } from "@/components/batch/BatchProgress";
import { AppShell } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/Loading";

export default function BatchPage() {
  return <Suspense fallback={<AppShell><div role="status" className="grid gap-3"><p>Loading invoices…</p><Skeleton className="h-32" /></div></AppShell>}><BatchProgress /></Suspense>;
}
