# Frontend engineering baseline (proposed Phase 0)

Retain existing Next.js App Router, strict TypeScript, Tailwind, TanStack Query and Motion; no dependency upgrades in Phase 0.

## Architecture
- Keep routes in web/src/app; use feature-oriented components (batch, invoice, report, saqr), shared UI primitives, and lib for API transport, DTOs, formatting and locale. Avoid generic abstractions until reused.
- Server components by default; client components for browser APIs, query providers and interactivity. Keep camera streams and timers cleaned up on unmount.
- Centralize typed API transport and error mapping. Derive contracts from approved backend OpenAPI once available; until then maintain explicit provisional DTOs. Mock at API boundary, not inside screens. Mock mode must be explicit and never silently replace failed production API calls.
- TanStack Query owns server state. Local state owns transient controls. Poll only while nonterminal invoices exist; stop on terminal states. Keep upload transport failure distinct from processing failure and manual review. Backend owns risk amounts and verified facts. Display integer fils via a shared formatter.
- Use semantic design tokens; mobile-first layouts, Arabic RTL, text labels for severity, reduced motion, keyboard/focus support and accessible controls. No guessed OCR overlays. Never expose unchecked model text or secrets.

## Quality gates
- Small focused PRs, review diff, document changes, no direct main pushes. No real invoices or secrets in fixtures/logs.
- Strict TypeScript; no unexplained any, suppression, unchecked casts or duplicated domain calculations. Prefer simple typed functions and composition.
- Existing CI: npm ci, lint, production build, tsc; backend ruff/mypy/pytest. Run relevant checks and report actual outcomes, not assumed success.
- Proposed tests: Vitest for pure helpers, React Testing Library for interaction, MSW for request-level fixtures, Playwright for core mobile flows. Install only in scoped implementation PR with lockfile and CI updates; no claim they are configured today.
- Cover success, empty/loading/error, permission denied, upload cap, retry, terminal polling, manual review, verified counter and report recipient/locale. Test synthetic data only. Physical phone HTTPS camera smoke test is required before demo.

## Definition of done
Acceptance criteria trace to PRD/delta; relevant tests added and passing; lint/build/typecheck pass; no new secret or real invoice; accessibility and mobile states reviewed; docs updated when contracts change; PR notes disclose test gaps. Backend contract and legal issues remain open until team agreement.
