# I.02 — PostgreSQL data model and constraints

**Owner:** Ibrahim · P0 · **Status:** Validating (14 models, PostgreSQL integration tests and migration validation passed; PR review pending) · **Dependencies:** I.01

**Read:** 26 Backend contract, 06 Data/API.

Implement Client, Batch, Invoice, InvoicePage, CheckRecord, InvoiceFinding, AgentRun, AgentToolCall, ProcessingAttempt, IdempotencyRecord, ClientReport, SupplierNote, ReportStatusEvent and FindingAuditEvent on the shared Declarative Base.

Requirements: UUID IDs, UTC timestamps, explicit enums, PostgreSQL JSONB for snapshots/evidence/boxes/fact refs; message/template/boxes on findings; Saqr mood/line/verified/template/fact refs on AgentRun; status enums; derived risk; nullable input VAT; unique/index constraints for report language, supplier note key, fixture IDs, idempotency scope/key, attempt number and page index. Replace legacy empty message placeholders in report-model PR; do not retain SupplierMessage.

Acceptance: Alembic sees all models; DB constraints/FKs enforce ownership and uniqueness; DTOs persist every documented field; enum/JSONB/null-money/cascade tests pass; PostgreSQL migration upgrade/downgrade passes.

Validation: model/repository tests, PostgreSQL migration tests, Ruff, mypy and full API suite.

## Implementation notes

14 models in `app/models/` on the shared Base; enums in `enums.py`. Judgment calls to confirm: `CheckRecord.review_status` is free text (allowed states not specified); `IdempotencyRecord.scope_resource_id` is NOT NULL (client-level operations pass the client id) so the unique key is enforceable; findings are unique per (invoice, rule, field_key) so reruns upsert; `SupplierNote.finding_ids` is a PostgreSQL UUID array; `Invoice.current_attempt_id` has no ORM relationship (its circular FK is created after both tables); composite, deferred foreign keys now enforce that a current attempt, AgentRun finding and AgentRun attempt belong to the same invoice while retaining the existing `ON DELETE` behavior. The empty legacy placeholder `supplier_message.py` is untouched and not imported. The no-op revision `22810f597f15` is retained because the local database had already recorded it; the ownership constraints are added in the following revision `4a7f31d2c9e6`. The initial Alembic migration is generated with `uv run alembic revision --autogenerate -m "initial schema"` against local WSL PostgreSQL, then reviewed by hand (enums, JSONB, FKs, circular FK ordering, downgrade) before commit.
## Validation evidence

- 14 SQLAlchemy models registered on the shared Base.
- PostgreSQL model integration tests: 9 passed.
- Full API test suite: 18 passed.
- Model metadata and database constraints validated.
- PostgreSQL ENUM, JSONB, UUID ARRAY and foreign-key behavior tested.
- Initial Alembic migration upgrade/downgrade cycle passed.
- Circular Invoice/ProcessingAttempt foreign key verified in PostgreSQL.
- Composite ownership constraints and cross-invoice rejection tests added; CI now runs Alembic upgrade/check/downgrade/upgrade against PostgreSQL.
