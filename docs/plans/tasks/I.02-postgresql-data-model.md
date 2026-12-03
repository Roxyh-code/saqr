# I.02 — PostgreSQL data model and constraints

**Owner:** Ibrahim · P0 · **Status:** Pending · **Dependencies:** I.01  
**Read:** 26 Backend contract, 06 Data/API.

Implement Client, Batch, Invoice, InvoicePage, CheckRecord, InvoiceFinding, AgentRun, AgentToolCall, ProcessingAttempt, IdempotencyRecord, ClientReport, SupplierNote, ReportStatusEvent and FindingAuditEvent on the shared Declarative Base.

Requirements: UUID IDs, UTC timestamps, explicit enums, PostgreSQL JSONB for snapshots/evidence/boxes/fact refs; message/template/boxes on findings; Saqr mood/line/verified/template/fact refs on AgentRun; status enums; derived risk; nullable input VAT; unique/index constraints for report language, supplier note key, fixture IDs, idempotency scope/key, attempt number and page index. Replace legacy empty message placeholders in report-model PR; do not retain SupplierMessage.

Acceptance: Alembic sees all models; DB constraints/FKs enforce ownership and uniqueness; DTOs persist every documented field; enum/JSONB/null-money/cascade tests pass; PostgreSQL migration upgrade/downgrade passes.

Validation: model/repository tests, PostgreSQL migration tests, Ruff, mypy and full API suite.
