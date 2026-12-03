import { Suspense } from "react";
import { ClientSetup } from "@/components/clients/ClientSetup";
import { AppShell } from "@/components/layout/AppShell";

export default function ClientsPage() {
  return <Suspense fallback={<AppShell><p role="status" className="text-support text-muted">Loading client setup…</p></AppShell>}><ClientSetup /></Suspense>;
}
