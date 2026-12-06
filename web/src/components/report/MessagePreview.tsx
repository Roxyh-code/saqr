"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/Card";
import { Button, buttonClassName } from "@/components/ui/Button";
import { getBrowserApi } from "@/lib/api";
import { queryKeys } from "@/lib/api/queries";
import { reportDestinations, sharingEnabled } from "@/lib/report-sharing";
import { demoWhatsAppMessage } from "@/lib/demo-whatsapp";
import { DemoWhatsApp } from "./DemoWhatsApp";
import type { Client, ClientReport, ReportEventType } from "@/lib/api/contracts";
import type { projectReport } from "@/lib/client-report";

export const previewLabels = {
  en: {
    header: "Message preview", title: "Ready to share.", notes: "Forward-ready notes", suppliers: "suppliers",
    loading: "Loading report…", preparing: "Preparing…", prepare: "Prepare report",
    batchError: "Couldn’t load the batch.", retry: "Retry", refresh: "Refresh", refreshReport: "Refresh report",
    ineligible: "A report requires completed invoices.", clientError: "Couldn’t verify the client contact.",
    uncertain: "Couldn’t confirm report preparation. Refresh before trying again.", reportError: "Couldn’t verify the report.",
    prepareHint: "Prepare a report from the completed checks.",
    prepareRejected: "Couldn’t prepare the report. Check the batch and try again.",
    whatsapp: "Open WhatsApp", copyReport: "Copy report", email: "Email", copyNote: "Copy supplier note",
    demo: "Sample report. Sharing is disabled.", disabled: "Sharing is not available for this report.",
    noPhone: "No valid WhatsApp contact.", requested: "Handoff requested. Review before sending.",
    copied: "Copied.", copyError: "Couldn’t copy. Select the text manually.",
    recordError: "Couldn’t confirm the action record.", retryRecord: "Retry recording",
    fallback: "Other sharing options",
  },
  ar: {
    header: "معاينة الرسالة", title: "جاهز للمشاركة", notes: "ملاحظات جاهزة للتحويل", suppliers: "موردين",
    loading: "جارٍ تحميل التقرير…", preparing: "جارٍ الإعداد…", prepare: "إعداد التقرير",
    batchError: "تعذر تحميل الدفعة.", retry: "إعادة المحاولة", refresh: "تحديث", refreshReport: "تحديث التقرير",
    ineligible: "يتطلب التقرير فواتير مكتملة.", clientError: "تعذر التحقق من جهة اتصال العميل.",
    uncertain: "تعذر تأكيد إعداد التقرير. حدّث التقرير قبل المحاولة مرة أخرى.", reportError: "تعذر التحقق من التقرير.",
    prepareHint: "أعد تقريرًا من عمليات التحقق المكتملة.",
    prepareRejected: "تعذر إعداد التقرير. تحقق من الدفعة ثم حاول مجددًا.",
    whatsapp: "فتح واتساب", copyReport: "نسخ التقرير", email: "البريد الإلكتروني", copyNote: "نسخ ملاحظة المورد",
    demo: "تقرير تجريبي. المشاركة معطلة.", disabled: "المشاركة غير متاحة لهذا التقرير.",
    noPhone: "لا يوجد رقم واتساب صالح.", requested: "تم طلب المشاركة. راجع الرسالة قبل الإرسال.",
    copied: "تم النسخ.", copyError: "تعذر النسخ. حدد النص يدويًا.",
    recordError: "تعذر تأكيد تسجيل الإجراء.", retryRecord: "إعادة محاولة التسجيل",
    fallback: "خيارات مشاركة أخرى",
  },
} as const;

type Attempt = { type: ReportEventType; key: string };

export function MessagePreview({ client, report, groups, demo }: {
  client: Client; report: ClientReport; groups: ReturnType<typeof projectReport>["groups"]; demo: boolean;
}) {
  const labels = previewLabels[report.language];
  const cache = useQueryClient();
  const allowed = sharingEnabled(report, client, process.env.NEXT_PUBLIC_API_MODE,
    process.env.NEXT_PUBLIC_REPORT_SHARING_ENABLED, demo);
  const { whatsapp, email } = reportDestinations(client, report);
  const testMessage = demoWhatsAppMessage(report, client, process.env.NEXT_PUBLIC_API_MODE, demo);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Attempt | null>(null);
  const [feedback, setFeedback] = useState("");
  const lock = useRef(false);
  const blocked = !allowed || busy || failed !== null;

  async function record(attempt: Attempt) {
    try {
      const result = await getBrowserApi().recordReportEvent(report.id, attempt.type, attempt.key);
      cache.setQueryData<ClientReport>(queryKeys.report(report.batch_id, report.language), previous =>
        previous?.id === report.id ? { ...previous, status: previous.status === "COPIED" ? "COPIED" : result.status } : previous);
      setFailed(null);
    } catch {
      setFailed(attempt);
      setFeedback(labels.recordError);
    }
  }

  function begin() {
    if (!allowed || lock.current || failed) return false;
    lock.current = true; setBusy(true); setFeedback("");
    return true;
  }
  function finish() { lock.current = false; setBusy(false); }

  async function copy(text: string, wholeReport: boolean) {
    if (!begin()) return;
    try {
      const attempt: Attempt | null = wholeReport ? { type: "COPIED", key: crypto.randomUUID() } : null;
      await navigator.clipboard.writeText(text);
      setFeedback(labels.copied);
      if (attempt) await record(attempt);
    } catch { setFeedback(labels.copyError); }
    finally { finish(); }
  }

  function handoff(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!begin()) { event.preventDefault(); return; }
    try {
      const attempt: Attempt = { type: "OPENED", key: crypto.randomUUID() };
      // Native link navigation is explicitly requested by this click. OPENED records
      // local handoff only; browser/app availability and delivery cannot be confirmed.
      setAttempted(true);
      setFeedback(labels.requested);
      void record(attempt).finally(finish);
    } catch { event.preventDefault(); finish(); }
  }

  async function retryRecord() {
    if (!allowed || lock.current || !failed) return;
    lock.current = true; setBusy(true);
    try { setFeedback(""); await record(failed); } finally { finish(); }
  }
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
        <div className="flex min-w-0 items-center gap-2">
          <p className="min-w-0 flex-1 break-words text-row font-bold"><bdi>{group.supplier_name}</bdi></p>
          <button type="button" disabled={blocked} aria-label={labels.copyNote + ": " + group.supplier_name}
            onClick={() => void copy(group.body, false)} className="grid size-11 shrink-0 place-items-center rounded-icon focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-50">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
          </button>
        </div>
        <p className="whitespace-pre-wrap break-words text-support text-muted" dir="auto">{group.body}</p>
      </Card>)}
    </section>
    <div className="grid min-w-0 gap-3">
      {testMessage ? <DemoWhatsApp key={report.id} locale={report.language} message={testMessage}/>
        : allowed && whatsapp && !blocked
          ? <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={handoff} data-single-line=""
              className={buttonClassName({ variant: "whatsapp", size: "large", className: "w-full" })}>{labels.whatsapp}</a>
          : <Button variant="whatsapp" size="large" disabled className="w-full">{labels.whatsapp}</Button>}
      {!allowed && !testMessage && <p role="status" className="text-support text-muted">{report.is_demo === true || demo || process.env.NEXT_PUBLIC_API_MODE === "mock" ? labels.demo : labels.disabled}</p>}
      {allowed && (!whatsapp || attempted) && <div className="grid gap-2">
        {!whatsapp ? <p className="text-support text-muted">{labels.noPhone}</p> : <p className="text-support text-muted">{labels.fallback}</p>}
        <Button variant="secondary" disabled={blocked} onClick={() => void copy(report.body, true)}>{labels.copyReport}</Button>
        {email && !blocked && <a href={email} onClick={handoff} className={buttonClassName({ variant: "secondary", className: "w-full" })}>{labels.email}</a>}
      </div>}
      {feedback && <p role="status" className="text-support text-muted">{feedback}</p>}
      {failed && allowed && <Button variant="secondary" disabled={busy} onClick={() => void retryRecord()}>{labels.retryRecord}</Button>}
    </div>
  </div>;
}
