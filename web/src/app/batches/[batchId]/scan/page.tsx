import { Suspense } from "react";
import { BatchScanner } from "@/components/camera/BatchScanner";
import { AppShell } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/Loading";

export default function ScanPage() {
  return <Suspense fallback={<AppShell><div role="status" className="grid gap-3"><p>Loading batch…</p><Skeleton className="h-32" /></div></AppShell>}><BatchScanner /></Suspense>;
}
