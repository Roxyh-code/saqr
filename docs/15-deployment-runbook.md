# Deployment and monitoring runbook (proposed)

## Release
Use web/ for Vercel Next.js and api/ for the persistent FastAPI host. Confirm exact host and environment settings before provisioning. Use HTTPS, explicit allowed origins, server-only provider secrets, PostgreSQL with persistent storage, Alembic migrations and a private upload volume. Public demo accepts synthetic invoices only pending access and retention decisions.

Before release: verify all currently implemented CI checks at the release SHA; verify DATABASE_URL resolves to PostgreSQL and Alembic is at head before serving traffic; record environment, release SHA, owner and smoke-test evidence. Do not approve a production release until PostgreSQL integration and migration tests are implemented and passing. The current CI workflow starts a PostgreSQL service and sets DATABASE_URL, but the backend tests only exercise the health endpoint and do not connect to the database; this is not PostgreSQL integration or migration coverage. Once I.01/I.02 implement persistence and migrations, make PostgreSQL-backed integration tests, migration upgrade tests and the contract's concurrency/idempotency cases required release gates. Check API /api/v1/health and mobile browser access, rear camera permission/capture/release and fallback; demo batch, polling, verified VAT counter, manual review, English/Arabic client report and WhatsApp recipient. Do not auto-send. Do not claim physical phone testing from viewport emulation.

## PostgreSQL operational gate

PostgreSQL is the only supported database for local development, CI and deployment. Run one API worker while MVP processing uses FastAPI in-process background tasks. Use a separate SQLAlchemy Session per request and per background task; never share request sessions. Apply migrations before deployment, confirm persistent storage/backups, and use the row-lock/idempotency policy in docs/26-backend-execution-contract.md. SQLite file paths, WAL configuration and BEGIN IMMEDIATE are not deployment options.

## Monitoring and triage
Follow 07's 9.05 pipeline observability contract for correlated IDs, stage outcomes, duration, versions, usage and retry/fallback metrics; use B.05 stale-attempt recovery rather than assuming background jobs survive restart. Avoid raw invoices, OCR content, identifiers, messages, secrets and prompts in logs. Use deployment logs and CI logs first; decide external monitoring only when needed.

On failure: establish impact, reproduce with synthetic data, inspect release SHA and sanitized logs, identify first failing stage. Create scoped fix PR and rerun tests. For severe regression, human owner approves rollback to last known-good compatible deployment; do not assume database migrations are reversible. Preserve data and record rollback evidence. Recheck smoke tests.

## Open decisions
Host accounts, deployment secrets, storage/retention, access controls, monitoring provider and rollback strategy need confirmation. This runbook does not provision infrastructure or establish live monitoring.
