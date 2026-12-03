# 24 — Mobile UI layout and visual quality standards

Required for all product screens. This document owns the shell, the content grid and vertical rhythm. Visual language, component recipes, per-screen block order and the layout audit live in [25](25-visual-language.md); token values in [16](16-design-tokens.md); accessibility in [17](17-accessibility-rtl.md). Dimensions are engineering baselines, not pixel-locked copies of an image.

## Shared content grid
- Reference viewport 390 × 844 CSS px; check 320, 360, 390, 430 and a desktop viewport. AppShell max width 430px; 100% on smaller screens; centred on desktop over `desktop-background`. Do not draw a simulated phone bezel or status bar.
- Inline gutter **20px** (16px below 360px) for header, content and bottom actions. Safe-area padding is applied once at the outer viewport. Nested components never add a second page gutter. Use logical inline/block properties so RTL mirrors.
- Every principal block (title, card, tile, field, CTA, dock) spans the grid width and starts on the gutter. Intentionally smaller *contained* elements (pills, icons, stickers, inline actions) sit inside a block. Align leading edges.
- No decorative bleed, cropped artwork, negative margins, fixed page width, horizontal overflow, or global overflow hiding. The only exceptions: the filter-chip row scrolls edge to edge and keeps the gutter as inner padding; the camera viewfinder is immersive. Art lives inside a bounded stage; SVG viewBoxes contain all geometry including strokes.

## Shell and vertical rhythm
- AppShell owns: header 16px top padding (top bar is 44px tall); main 20px block padding; footer 0 top / 24px bottom. Bottom actions go in the footer slot or in a floating dock (see 25 §6.5) — never both.
- Spacing scale: 4 (mark ↔ label), 8 (title ↔ subtitle, stacked actions, headline ↔ stage), 10 (stacked cards), 12 (section header ↔ content, tile grid gap, related rows), 14 (chip row ↔ list), 16 (card padding, callout ↔ disclaimer), 20 (top bar ↔ first block, block ↔ block within a group), 24 (separate sections), 32 (only for a major break). Use the listed scale, including the explicit 10px and 14px row gaps; group by meaning, never distribute evenly.
- Exactly one flexible space per screen: the character stage, or a spacer before the bottom action. Never `space-between` on the page column, never fixed screen heights. Short screens, 200% text zoom and long translations scroll naturally and never overlap.
- With a floating dock, scrolling content ends with `dock-clearance` (88px) bottom padding so the last item can scroll above the dock.
- Per-screen block order and gaps: [25 §7](25-visual-language.md#7-screen-recipes-block-order-and-gaps).

## Typography and components
- Plus Jakarta Sans; type roles from 16/25 only. Hero and metric sizes are container-relative (`cqi`), never viewport-relative. Single-line labels (buttons, pills, chips, stickers) never wrap: size the container or shorten the copy.
- Primary CTA 60px, secondary 52px, text actions and icon buttons ≥ 44px, fields 52px. Disabled controls use the shared disabled treatment; keep a concise accessible reason where needed. Do not add visible development-progress copy for unfinished features. Keep only user-relevant instructions, validation, error, safety and empty-state messages.
- Reuse AppShell, AppHeader, SkipLink, Button, Card, StatusBadge, TextField, ProgressBar. Build feature components following the recipes in 25; avoid duplicate variants and blanket CSS overrides.

## Production-like preview copy
- Preview screens must match the intended final UI: use approved product copy, plausible synthetic fixture values, or neutral placeholders/skeletons within the final component footprint. Do not introduce temporary mock-mode banners, implementation notes, feature-progress text, or controls that would later need removing. Record mode, limitations and pending work in developer configuration/docs and task plans instead.
- Keep actual loading, validation, error, missing-data and recovery states, and the safety cues required to prevent synthetic reports or unverified findings being mistaken for real outputs. Never enable external sending from mock mode. Developer previews use explicitly configured synthetic-only data; live mode never falls back to mock.

## Visual quality gate
Before a UI feature is visually complete:
1. Run the layout audit (`web/tests/e2e/layout-audit.spec.ts`) with the new route added; it must report no issues at 320, 360, 390 and 430px.
2. Inspect real screenshots at 390 × 844 and 320px; compare to the reference page and the recipes in 25; note deliberate deviations in the task plan.
3. Check edges, typography roles, group gaps, touch sizes, full art bounds, short-viewport scroll, 200% zoom, keyboard focus and RTL.
4. Attach screenshots or record why unavailable. Human visual review is required; green CI alone is not visual approval. No physical-device claim from emulation only.
