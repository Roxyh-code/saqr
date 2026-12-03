# Testing strategy and quality gates (maintained)

## Quality gates
- Small focused PRs, review diff, document changes, no direct main pushes. No real invoices or secrets in fixtures/logs.
- Strict TypeScript; no unexplained any, suppression, unchecked casts or duplicated domain calculations. Prefer simple typed functions and composition.
- Existing CI: npm ci, Vitest unit/component tests, lint, production build, tsc; backend ruff/mypy/pytest. Run relevant checks and report actual outcomes, not assumed success.
- Vitest, React Testing Library and jsdom are configured; Playwright mobile smoke tests and layout audits run in the browser CI matrix introduced by 0.21; verify both job results. Local reruns remain supported. MSW is optional and not installed. Add feature tests with implementation; see docs/22-frontend-test-setup.md and docs/23-e2e-testing.md.
- Cover success, empty/loading/error, permission denied, upload cap, retry, terminal polling, manual review, verified counter and report recipient/locale. Test synthetic data only. Physical phone HTTPS camera smoke test is required before demo. For backend harness changes, apply B.01–B.05 acceptance in 02/04/05, and 9.05/9.08 metrics/evaluation in 07.

## Definition of done
Acceptance criteria trace to current owning docs and PLAN; relevant tests added and passing; lint/build/typecheck and both browser regression jobs pass; no new secret or real invoice; accessibility and mobile states reviewed; docs updated when contracts change; PR notes disclose test gaps. Backend contract and legal issues remain open until team agreement.
