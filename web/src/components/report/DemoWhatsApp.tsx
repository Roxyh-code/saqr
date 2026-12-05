"use client";

import { useId, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button, buttonClassName } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { demoWhatsAppUrl, normalizeTestPhone } from "@/lib/demo-whatsapp";
import type { Locale } from "@/lib/api/contracts";

const labels = {
  en: {
    start: "Open test WhatsApp", title: "Test recipient", phone: "International WhatsApp number",
    confirm: "I control this number or have permission to use it for this test.",
    sample: "Synthetic demo only — never a real customer report.",
    invalid: "Enter a number with its country code, starting with +.",
    preview: "Test message", open: "Open WhatsApp composer", cancel: "Cancel",
    review: "Review the message in WhatsApp before sending.",
  },
  ar: {
    start: "فتح واتساب للاختبار", title: "مستلم الاختبار", phone: "رقم واتساب الدولي",
    confirm: "هذا رقمي أو لدي إذن باستخدامه للاختبار.",
    sample: "عرض تجريبي ببيانات اصطناعية فقط، وليس تقرير عميل حقيقي.",
    invalid: "أدخل الرقم مع رمز الدولة بدءًا بعلامة +.",
    preview: "رسالة الاختبار", open: "فتح محرر واتساب", cancel: "إلغاء",
    review: "راجع الرسالة في واتساب قبل الإرسال.",
  },
} as const;

export function DemoWhatsApp({ locale, message }: { locale: Locale; message: string }) {
  const t = labels[locale];
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [phone, setPhone] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const valid = normalizeTestPhone(phone);
  const url = demoWhatsAppUrl(locale, phone, confirmed);
  function close() { setExpanded(false); setPhone(""); setConfirmed(false); }

  return <div className="grid min-w-0 gap-3" data-demo-whatsapp="">
    <p className="text-support text-muted">{t.sample}</p>
    {!expanded ? <Button variant="whatsapp" size="large" className="w-full" onClick={() => setExpanded(true)}>{t.start}</Button>
      : <Card className="grid min-w-0 gap-3">
          <h2 className="text-title font-extrabold">{t.title}</h2>
          <TextField id={id + "-phone"} label={t.phone} type="tel" inputMode="tel" autoComplete="off" dir="ltr"
            value={phone} onChange={event => { setPhone(event.target.value); setConfirmed(false); }}
            error={phone.trim() && !valid ? t.invalid : undefined}/>
          <label className="flex min-h-11 items-start gap-2 text-support">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--saqr-foreground)]" checked={confirmed} disabled={!valid}
              onChange={event => setConfirmed(event.target.checked)}/>
            <span className="min-w-0 break-words">{t.confirm}</span>
          </label>
          <p className="text-row font-bold">{t.preview}</p>
          <p className="whitespace-pre-wrap break-words text-support" dir="auto">{message}</p>
          <p className="text-support text-muted">{t.review}</p>
          {url ? <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
            className={buttonClassName({ variant: "whatsapp", size: "large", className: "w-full !px-3" })} onClick={close}>{t.open}</a>
            : <Button variant="whatsapp" size="large" disabled className="w-full !px-3">{t.open}</Button>}
          <Button variant="text" onClick={close}>{t.cancel}</Button>
        </Card>}
  </div>;
}
