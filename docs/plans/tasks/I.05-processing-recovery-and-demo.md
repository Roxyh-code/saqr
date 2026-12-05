# I.05 — Processing attempts, recovery and demo batch

**Owner:** Ibrahim · P0 · **Status:** Implemented locally on `feat/i05-processing-recovery-demo`; PostgreSQL/full-suite/PR/CI validation pending · **Dependencies:** I.01–I.04
**Read:** 26 Backend contract, 02 Lifecycle/B.05, 07 Reliability.

Persist ProcessingAttempt IDs/numbers/status/heartbeat/terminal state/retry parent/error. Use one API worker for FastAPI BackgroundTasks MVP; each task opens/closes its own SQLAlchemy Session. Never keep a DB transaction during provider calls; verify current attempt before applying late output. Retry only retryable FAILED invoices via /invoices/{id}/retry, preserving invoice ID and creating a new attempt. Mark stale attempts recoverable; discard superseded results.

Ship eight synthetic fixtures with versioned manifest; process through ordinary create/storage/processing/rules/persistence using deterministic mock adapters, never precomputed READY rows. Seed only empty batch; same seed returns existing rows; demo rows count toward 20; conflicting/non-empty returns 409.

Acceptance: duplicate replay, stale heartbeat, late provider response, invalid retry state, per-task session isolation, no duplicated findings/risk/reports and exactly eight stable fixture identities.

Validation: PostgreSQL lifecycle/attempt/replay tests and full backend checks.


## Implementation scope on this branch

- Create one queued `ProcessingAttempt` for every uploaded invoice and enqueue a FastAPI background task using only invoice/attempt IDs; each task owns short-lived SQLAlchemy sessions and never holds a database transaction across OCR/model calls.
- Run the I.04 integration in order: `read_reliably` → persisted `CheckRecord` projection → `project_rule_facts` → same-client retained-invoice lookup → `evaluate_invoice`; persist extraction facts, stable findings, invoice risk and batch VAT-at-risk atomically after verifying the attempt is still current.
- Add heartbeat updates, stale-running attempt recovery, superseded-result rejection and failed-only retry at `/invoices/{invoice_id}/retry`, preserving the invoice ID and linking a new attempt to its predecessor.
- Derive terminal invoice/batch states from persisted rows and make processing failures store only sanitized error codes.
- Add a versioned eight-invoice synthetic manifest and deterministic demo OCR/model adapters. Seed through the same private-page, invoice, attempt and processing pipeline; exact seed replay returns existing resources, while a non-empty or differently seeded batch conflicts.
- Add focused service tests and PostgreSQL integration coverage for attempt lifecycle, heartbeat/staleness, retry, late completion, idempotent demo replay, non-empty demo conflicts, and batch/risk aggregation.

No provider result, tax policy, finding or READY state may be fabricated by the demo seed endpoint. The demo adapters provide source-reading candidates and OCR evidence; the normal reliability gate, rule engine and persistence path still decide the result. R1–R4 remain provisional.


## Implementation delivered on this branch

- Upload now persists one `QUEUED` attempt per invoice, marks the batch `PROCESSING`, and schedules an ID-only FastAPI background task. The worker uses its own short-lived sessions; provider/OCR work runs outside DB transactions.
- Real uploads use the explicitly configured OpenAI transport and Tesseract OCR. The default `LLM_PROVIDER=mock` fails closed with `PROVIDER_UNAVAILABLE`; it never fabricates customer extraction data.
- The worker records `RUNNING` timestamps and heartbeats, recovers stale current attempts as retryable `FAILED/PROCESSING_STALE`, supersedes non-current attempts, and checks invoice/attempt/batch ownership before persisting extraction/findings/risk. The commit path independently rejects a stale heartbeat even if a recovery sweep has not run yet; stale/late provider output cannot overwrite a replacement attempt.
- Retry is `POST /api/v1/invoices/{invoice_id}/retry`, restricted to failed invoices whose sanitized error code is in the retry allowlist. It retains the invoice and page IDs, links the next attempt using `retry_of_id`, and puts the batch back into `PROCESSING`.
- Batch lifecycle is derived from non-deleted invoice rows. Batch VAT-at-risk and unquantified-invoice totals are recomputed from one `RiskInvoice` per invoice; their persistence is added by migration `7b3f0d8a1c42`.
- `POST /api/v1/batches/{batch_id}/demo` seeds eight synthetic PNGs from `api/data/demo/manifest-v1.json` through the ordinary private storage, invoice-page, attempt, reliability, R1–R4 and persistence path. The adapters are deterministic demo-only readers, not precomputed READY/findings rows. Exact replay returns HTTP 200 with existing invoice IDs; non-empty/differently seeded batches return 409.
- The existing ownership migration is included in the new migration chain: `7b3f0d8a1c42` now follows `4a7f31d2c9e6`, avoiding multiple Alembic heads.

## Validation evidence and remaining blockers

- `cd api && PYTHONPATH=. python -m compileall -q app tests` — passed.
- `cd api && PYTHONPATH=. pytest -q tests/test_processing.py` — 3 passed. This exercises all eight fixtures through canonical page bytes, `read_reliably`, rule projection and R1–R4; it also checks invoice/batch status derivation and retryable errors.
- Offline non-PostgreSQL suite: `cd api && PYTHONPATH=. pytest -q --ignore=tests/test_health.py --ignore=tests/test_models_db.py -k 'not test_engine_uses_postgres_url_finite_pool_and_pre_ping'` — 252 passed, 1 deselected. `test_health.py` cannot import the routes under the installed FastAPI 0.128.2 because the project requires FastAPI >=0.165.0 (the installed `APIRouter.post()` does not accept the project's `max_body_size` parameter); the selected DB-session test cannot create the PostgreSQL engine because `psycopg` is absent.
- `PYTHONPATH=. alembic heads` — one head, `7b3f0d8a1c42`. `PYTHONPATH=. alembic upgrade head --sql` — generated the complete PostgreSQL migration SQL successfully; this is not a live database upgrade.
- `git diff --check` — passed.
- Combined focused I.04 + I.05 suite (`test_arithmetic.py`, `test_normalization.py`, `test_risk.py`, `test_rules.py`, `test_processing.py`) — 105 passed in 2.20s.
- Direct eight-fixture pipeline check — all expected outcomes observed: clean invoice; duplicate; R3 check-record; R2 VAT mismatch; missing supplier TRN; missing buyer name; source-review/manual-review; and combined R3/R4 duplicate.
- PostgreSQL tests were added for stale recovery, retry attempt linkage, stale-heartbeat commit rejection, superseded late-result rejection, seed lifecycle, replay, stable invoice IDs, risk aggregation and non-empty conflict. They could not execute in this runtime because `psycopg` is not installed and no PostgreSQL server/container runtime is available. These are not claimed as passing.
- Full pytest/API test collection is also blocked here by an environment mismatch: installed FastAPI is 0.128.2, while `api/pyproject.toml` requires FastAPI >=0.165.0 and the existing route contracts use the newer `max_body_size`/`form_limits` parameters. `uv run` attempted to download the locked Python 3.12.12 runtime and failed because DNS/network access is unavailable.
- No PostgreSQL migration upgrade, full backend suite, mypy/Ruff run, upstream freshness/PR-overlap check, PR, CI run or independent review is claimed. The collaboration preflight also could not contact GitHub due DNS failure.
- I.04's focused 95-test, Ruff and mypy evidence remains recorded in its task plan; its previously documented full-suite/PG and legal/FTA limitations remain open.

The demo adapters and all rules remain engineering fixtures. R1–R4 values, severities and source references remain provisional pending product/FTA/legal review. FastAPI `BackgroundTasks` is an MVP in-process runner, not a durable queue; deployment must add durable dispatch/recovery before relying on it for production workloads.
