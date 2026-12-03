# Saqr design tokens (Task 1.01)

Source of truth: web/src/styles/tokens.css. Use semantic Tailwind utilities (bg-background, text-foreground, bg-primary, text-primary-foreground, bg-risk-high-surface, text-risk-high, rounded-card) or CSS custom properties; do not duplicate hex values across components. Tailwind v4 uses @theme inline. Brand colours and Plus Jakarta Sans follow docs/03-frontend-and-experience.md. Additional neutrals, risk shades, typography sizes, spacing and radius are proposed implementation choices. Light theme is the current product baseline; a separate dark theme is out of scope. Shared layout dimensions and visual acceptance are defined in [24](24-ui-layout-standards.md); the Welcome screen is implemented with provisional artwork.

## Palette

| Token | Value |
|---|---|
| background | #F7EEDF |
| desktop-background | #E2E5E0 |
| foreground | #123B3A |
| surface | #FFFDF8 |
| surface-accent | #BFE3DC |
| primary | #123B3A |
| primary-foreground | #FFFFFF |
| muted | #49635F |
| border | #B4C2B7 |
| risk-high | #A52A24 |
| risk-high-surface | #FCE0DF |
| risk-medium | #805200 |
| risk-medium-surface | #F9E7B7 |
| risk-clear | #24623D |
| risk-clear-surface | #DCEDE0 |
| whatsapp | #087B42 |
| whatsapp-foreground | #FFFFFF |
| focus | #126B66 |

## Contrast calculation

WCAG sRGB relative luminance calculation for intended normal-text pairs (minimum 4.5:1):

| Pair | Ratio |
|---|---:|
| foreground / background | 10.66:1 |
| foreground / surface | 12.06:1 |
| foreground / surface-accent | 8.90:1 |
| primary-foreground / primary | 12.26:1 |
| muted / background | 5.64:1 |
| risk-high / risk-high-surface | 5.70:1 |
| risk-medium / risk-medium-surface | 5.49:1 |
| risk-clear / risk-clear-surface | 5.96:1 |
| whatsapp-foreground / whatsapp | 5.35:1 |

This is a static token contrast check, not a rendered accessibility audit. Borders/focus, RTL typography, touch targets, and all component states require verification in later tasks. Risk is never communicated by colour alone. Arabic uses system fallback pending dedicated RTL typography task. No dependency changes. No business pages or scanner implementation.

## Layout tokens

App max width 430px (26.875rem); page gutter 24px (16px compact); section gap 24px; primary large action 60px; regular touch target 44px. Values live in tokens.css, consumed by AppShell and Button. See [24](24-ui-layout-standards.md) for responsive rules.
