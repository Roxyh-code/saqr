# Testing strategy and quality gates (proposed Phase 0)

## Quality gates
- Small focused PRs, review diff, document changes, no direct main pushes. No real invoices or secrets in fixtures/logs.
- Strict TypeScript; no unexplained any, suppression, unchecked casts or duplicated domain calculations. Prefer simple typed functions and composition.
- Existing CI: npm ci, lint, production build, tsc; backend ruff/mypy/pytest. Run relevant checks and report actual outcomes, not assumed success.
- Proposed tests: Vitest for pure helpers, React Testing Library for interaction, MSW for request-level fixtures, Playwright for core mobile flows. Install only in scoped implementation PR with lockfile and CI updates; no claim they are configured today.
- Cover success, empty/loading/error, permission denied, upload cap, retry, terminal polling, manual review, verified counter and report recipient/locale. Test synthetic data only. Physical phone HTTPS camera smoke test is required before demo.

## Definition of done
Acceptance criteria trace to PRD/delta; relevant tests added and passing; lint/build/typecheck pass; no new secret or real invoice; accessibility and mobile states reviewed; docs updated when contracts change; PR notes disclose test gaps. Backend contract and legal issues remain open until team agreement.
