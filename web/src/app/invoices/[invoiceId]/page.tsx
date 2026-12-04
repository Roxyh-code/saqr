import { Suspense } from "react";
import { InvoiceReview } from "@/components/invoice/InvoiceReview";
import { AppShell } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/Loading";

export default function InvoiceDetailPage() {
  return <Suspense fallback={<AppShell><div role="status" className="grid gap-3"><p>Loading invoice…</p><Skeleton className="h-56" /></div></AppShell>}><InvoiceReview /></Suspense>;
}
