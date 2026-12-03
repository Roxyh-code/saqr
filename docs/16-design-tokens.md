# Saqr design tokens (Tasks 1.01, 1.11)

Source of truth: `web/src/styles/tokens.css`. Use semantic Tailwind utilities (`bg-background`, `text-foreground`, `bg-primary`, `bg-risk-high-surface`, `rounded-card`, `text-page`, `shadow-float`) or the CSS custom properties; never hard-code hex values, radii or font sizes in components. Tailwind v4 uses `@theme inline`. How each token is used is defined in [25 — visual language](25-visual-language.md); the shell and grid in [24](24-ui-layout-standards.md). Light theme is the product baseline; a dark theme is out of scope.

## Colour

| Token | Value | Role |
|---|---|---|
| background | #F7EEDF | Page ground (sand) |
| desktop-background | #E2E5E0 | Surround outside the 430px app column |
| foreground / primary | #123B3A | Ink: text, primary fills, risk tile |
| primary-foreground | #FFFFFF | Text on ink |
| ink-deep | #0E2B2A | Floating dock |
| surface | #FFFDF8 | Cards, rows, chips |
| surface-accent | #BFE3DC | Character blob, accent panels, count bubbles |
| accent-soft | #A9D7CF | Labels on ink, thinking dots |
| gold | #F2C14E | Highlighter, CTA go-circle, dock primary, in-progress segment (never text on sand) |
| brand-mark | #B07A3B | Wordmark full stop, decorative character accents |
| muted | #49635F | Secondary text; control boundaries |
| border | #B4C2B7 | Decorative only (1.7:1 on sand — not for control boundaries) |
| divider | #EADFCB | Card hairlines and row separators (decorative) |
| track | #E6DCCB | Empty progress track |
| risk-high / -surface | #A52A24 / #FCE0DF | HIGH, failed |
| risk-medium / -surface | #805200 / #F9E7B7 | MEDIUM |
| risk-clear / -surface | #24623D / #DCEDE0 | CLEAR |
| review / review-surface | #39434B / #E4E8EA | Needs review (neutral, not a risk level) |
| whatsapp / whatsapp-foreground | #25D366 / #0B3B24 | WhatsApp actions only |
| camera | #0F1A19 | Immersive camera background |
| scan-frame | #F4C04E | Viewfinder corners and scan line |
| focus | #126B66 | Focus ring |

## Contrast (WCAG relative luminance, normal text ≥ 4.5:1)

| Pair | Ratio |
|---|---:|
| foreground / background | 10.66:1 |
| foreground / surface | 12.06:1 |
| foreground / surface-accent | 8.90:1 |
| primary-foreground / primary | 12.26:1 |
| primary-foreground / ink-deep | 15.03:1 |
| accent-soft / primary | 7.77:1 |
| foreground / gold | 7.31:1 |
| ink-deep / gold | 8.95:1 |
| muted / background | 5.64:1 |
| muted / surface | 6.39:1 |
| risk-high / risk-high-surface | 5.70:1 |
| risk-medium / risk-medium-surface | 5.49:1 |
| risk-clear / risk-clear-surface | 5.96:1 |
| review / review-surface | 8.19:1 |
| whatsapp-foreground / whatsapp | 6.36:1 |

`divider` on background is 1.15:1 and `border` 1.7:1: both are decorative. Inputs and other control boundaries use `muted` (≥ 3:1). Risk is never communicated by colour alone. This is a static calculation, not a rendered accessibility audit.

## Type roles

Size tokens pair a line height (`--text-<role>--line-height`). Weights and tracking are fixed per role in [25 §3](25-visual-language.md#3-type-roles).

| Utility | Size | Line height | Weight |
|---|---|---|---|
| `text-hero` | clamp(36px, 12.5cqi, 50px) | 0.98 | 800 |
| `text-metric` | clamp(34px, 10.5cqi, 44px) | 1.0 | 800 |
| `text-page` (alias `text-display`) | 28px | 1.1 | 800 |
| `text-number` | 24px | 1.1 | 800 |
| `text-wordmark` | 22px | 1.2 | 800 |
| `text-title` | 18px | 1.3 | 800 |
| `text-body` | 16px | 1.5 | 500 |
| `text-row` | 15px | 1.3 | 700 |
| `text-support` | 14px | 1.45 | 500–600 |
| `text-label` (alias `text-caption`) | 12px | 1.35 | 700–800 |

`cqi` sizes resolve against the app shell container. Inputs never use less than 16px.

## Layout, shape, depth and motion

| Token | Value |
|---|---|
| app-max-width | 430px |
| page-gutter / compact | 20px / 16px below 360px |
| group-gap / section-gap | 20px / 24px |
| primary / secondary action height | 60px / 52px |
| field-height | 52px |
| touch-target | 44px |
| dock-clearance | 88px (bottom padding under content when a floating dock is present) |
| radius-control (fields) | 16px |
| radius-icon (square icon buttons, tiles) | 14px |
| radius-card (rows, invoice cards) | 22px |
| radius-tile (tiles, panels, sheets) | 26px |
| radius-pill | 9999px |
| shadow-float | 0 14px 30px ink-deep/32% — dock, sheets |
| shadow-sticker | 0 8px 18px ink/14% — stickers, character |
| shadow-cta | 0 6px 18px ink/22% — primary CTA |
| motion fast / base / slow | 120 / 200 / 320ms, ease cubic-bezier(.2,.8,.2,1) |

Cards are flat (no shadow). Add a token here before using a new value anywhere.
