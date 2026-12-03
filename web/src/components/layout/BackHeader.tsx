import Link from "next/link";

export function BackHeader({ href, title, eyebrow, backLabel }: { href: string; title: string; eyebrow?: string; backLabel: string }) {
  return (
    <div className="flex min-h-[var(--saqr-touch-target)] min-w-0 items-center gap-3">
      <Link href={href} aria-label={backLabel} className="grid size-[var(--saqr-touch-target)] shrink-0 place-items-center rounded-pill bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rtl:rotate-180">
          <path d="m15 5-7 7 7 7" />
        </svg>
      </Link>
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="text-label font-bold text-muted">{eyebrow}</p>}
        <p className="text-title font-extrabold tracking-[-0.02em]">{title}</p>
      </div>
    </div>
  );
}
