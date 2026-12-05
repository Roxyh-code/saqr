import { Suspense } from "react";
import { ClientReportScreen } from "@/components/report/ClientReportScreen";
import { AppShell } from "@/components/layout/AppShell";

export default function ReportPage() {
  return <Suspense fallback={<AppShell><p role="status">Loading report…</p></AppShell>}><ClientReportScreen /></Suspense>;
}
