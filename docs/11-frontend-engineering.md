# Frontend engineering baseline (proposed Phase 0)

Retain existing Next.js App Router, strict TypeScript, Tailwind, TanStack Query and Motion; no dependency upgrades in Phase 0.

## Architecture
- Keep routes in web/src/app; use feature-oriented components (batch, invoice, report, saqr), shared UI primitives, and lib for API transport, DTOs, formatting and locale. Avoid generic abstractions until reused.
- Server components by default; client components for browser APIs, query providers and interactivity. Keep camera streams and timers cleaned up on unmount.
- Centralize typed API transport and error mapping. Derive contracts from approved backend OpenAPI once available; until then maintain explicit provisional DTOs. Mock at API boundary, not inside screens. Mock mode must be explicit and never silently replace failed production API calls.
- TanStack Query owns server state. Local state owns transient controls. Poll only while nonterminal invoices exist; stop on terminal states. Keep upload transport failure distinct from processing failure and manual review. Backend owns risk amounts and verified facts. Display integer fils via a shared formatter.
- Use semantic design tokens; mobile-first layouts, Arabic RTL, text labels for severity, reduced motion, keyboard/focus support and accessible controls. No guessed OCR overlays. Never expose unchecked model text or secrets.

- Every product screen follows [24 — UI layout standards](24-ui-layout-standards.md). Use the shared AppShell content grid and footer slot, reuse semantic controls, and record actual visual acceptance separately from unit/CI results.
