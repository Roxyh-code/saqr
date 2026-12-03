# Deployment and monitoring runbook (proposed)

## Release
Use web/ for Vercel Next.js and api/ for the persistent FastAPI host. Confirm exact host and environment settings before provisioning. Use HTTPS, explicit allowed origins, server-only provider secrets, persistent database and upload volume. Public demo accepts synthetic invoices only pending access and retention decisions.

Before release: verify required CI checks at the release SHA; record environment, release SHA, owner and smoke-test evidence. Check API /api/v1/health and mobile browser access, rear camera permission/capture/release and fallback; demo batch, polling, verified VAT counter, manual review, English/Arabic client report and WhatsApp recipient. Do not auto-send. Do not claim physical phone testing from viewport emulation.

## Monitoring and triage
Follow 07's 9.05 pipeline observability contract for correlated IDs, stage outcomes, duration, versions, usage and retry/fallback metrics; use B.05 stale-attempt recovery rather than assuming background jobs survive restart. Avoid raw invoices, OCR content, identifiers, messages, secrets and prompts in logs. Use deployment logs and CI logs first; decide external monitoring only when needed.

On failure: establish impact, reproduce with synthetic data, inspect release SHA and sanitized logs, identify first failing stage. Create scoped fix PR and rerun tests. For severe regression, human owner approves rollback to last known-good compatible deployment; do not assume database migrations are reversible. Preserve data and record rollback evidence. Recheck smoke tests.

## Open decisions
Host accounts, deployment secrets, storage/retention, access controls, monitoring provider and rollback strategy need confirmation. This runbook does not provision infrastructure or establish live monitoring.
