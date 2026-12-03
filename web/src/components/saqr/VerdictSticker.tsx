import type { ReactNode } from "react";

type StickerTone = "clear" | "high" | "medium";
const tones: Record<StickerTone, string> = {
  clear: "bg-risk-clear",
  high: "bg-risk-high",
  medium: "bg-risk-medium",
};
const glyphs: Record<StickerTone, string> = { clear: "✓", high: "!", medium: "?" };

// Decorative example only. Actual findings use the typed StatusBadge and verified DTOs.
export function VerdictSticker({ tone, children, className = "" }: { tone: StickerTone; children: ReactNode; className?: string }) {
  return (
    <div data-sticker="" aria-hidden="true" className={`saqr-verdict-sticker ${className}`}>
      <span className={`saqr-sticker-glyph ${tones[tone]}`}>{glyphs[tone]}</span>
      {children}
    </div>
  );
}
