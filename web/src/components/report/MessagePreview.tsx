import { Card } from "@/components/ui/Card";
import type { Client, ClientReport } from "@/lib/api/contracts";
import type { projectReport } from "@/lib/client-report";

export const previewLabels = {
  en: {
    header: "Message preview", title: "Ready to share.", notes: "Forward-ready notes", suppliers: "suppliers",
    loading: "Loading report…", preparing: "Preparing…", prepare: "Prepare report",
    batchError: "Couldn’t load the batch.", retry: "Retry", refresh: "Refresh", refreshReport: "Refresh report",
    ineligible: "A report requires completed invoices.", clientError: "Couldn’t verify the client contact.",
    uncertain: "Couldn’t confirm report preparation. Refresh before trying again.", reportError: "Couldn’t verify the report.",
    prepareHint: "Prepare a report from the completed checks.",
  },
  ar: {
    header: "معاينة الرسالة", title: "جاهز للمشاركة", notes: "ملاحظات جاهزة للتحويل", suppliers: "موردين",
    loading: "جارٍ تحميل التقرير…", preparing: "جارٍ الإعداد…", prepare: "إعداد التقرير",
    batchError: "تعذر تحميل الدفعة.", retry: "إعادة المحاولة", refresh: "تحديث", refreshReport: "تحديث التقرير",
    ineligible: "يتطلب التقرير فواتير مكتملة.", clientError: "تعذر التحقق من جهة اتصال العميل.",
    uncertain: "تعذر تأكيد إعداد التقرير. حدّث التقرير قبل المحاولة مرة أخرى.", reportError: "تعذر التحقق من التقرير.",
    prepareHint: "أعد تقريرًا من عمليات التحقق المكتملة.",
  },
} as const;

export function MessagePreview({ client, report, groups }: {
  client: Client; report: ClientReport; groups: ReturnType<typeof projectReport>["groups"];
}) {
  const labels = previewLabels[report.language];
  return <div className="grid min-w-0 gap-5">
    <Card tone="accent" className="grid gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-pill bg-foreground text-primary-foreground">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>
        </span>
        <div className="min-w-0 flex-1"><p className="break-words text-row font-bold"><bdi>{client.display_name}</bdi></p>
          {client.contact_name && <p className="break-words text-support text-muted"><bdi>{client.contact_name}</bdi></p>}
        </div>
      </div>
      <Card><p className="whitespace-pre-wrap break-words text-support" dir="auto">{report.body}</p></Card>
    </Card>
    <section className="grid min-w-0 gap-3" aria-labelledby="notes-title">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h2 id="notes-title" className="text-title font-extrabold">{labels.notes}</h2>
        <p className="text-support text-muted"><bdi>{groups.length}</bdi> {labels.suppliers}</p>
      </div>
      {groups.map(group => <Card key={group.key} className="grid gap-2">
        <p className="break-words text-row font-bold"><bdi>{group.supplier_name}</bdi></p>
        <p className="whitespace-pre-wrap break-words text-support text-muted" dir="auto">{group.body}</p>
      </Card>)}
    </section>
  </div>;
}
