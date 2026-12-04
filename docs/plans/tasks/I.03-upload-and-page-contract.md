# I.03 — Invoice upload, private storage and page contract

- Task IDs / owner / priority: I.03 / Ibrahim / P0
- Status: Ready for review (PR #13 is open and ready; local backend validation and all GitHub Actions checks passed)
- Base / working branch / PR: `main` / `feat/i03-upload-private-storage` / [PR #13](https://github.com/ibrahimMohamed124/saqr/pull/13)
- Last verified checkpoint: I.01 and I.02 merged in PR #12; PostgreSQL 17 + Alembic upgrade/check/downgrade tested locally by owner.

## Objective and references

Implement a safe backend upload boundary: one multipart file is one invoice; files are validated by actual content, stored privately under server-generated keys, split into canonical page resources, and attached to a batch subject to the PostgreSQL transaction-locked 20-invoice cap. Supporting R3 documents are uploaded separately as CheckRecords.

Read and follow:
- [Master plan](../PLAN.md), [I.03 task](I.03-upload-and-page-contract.md), [repository agent guide](../../../AGENTS.md)
- [Backend execution contract](../../26-backend-execution-contract.md), especially sections 4, 7, 8 and 10
- [Invoice lifecycle and upload policy](../../02-invoice-processing.md)
- [Data model and API](../../06-data-model-and-api.md)
- [Quality, security and file safety](../../07-quality-security-and-deployment.md)
- [Delivery decisions](../../08-delivery-and-open-decisions.md)
- [Tech stack reference](../../09-tech-stack-reference.md); use versions already pinned in `api/pyproject.toml` and `api/uv.lock`.

Dependencies: I.01 and I.02 are merged. I.04 may proceed separately; this work must not implement Roxy-owned extraction/OCR/agent providers.

## Scope and non-goals

In scope:
- Multipart invoice upload, content/signature validation, bounded per-file reads and aggregate request parsing/body limits, PDF page validation and canonical page dimensions.
- Private local storage using opaque server-generated keys, staging/rollback cleanup and private page retrieval.
- Separate CheckRecord upload endpoint and private storage metadata.
- PostgreSQL `SELECT FOR UPDATE` batch-cap enforcement shared by invoice uploads.
- Upload/API schemas, stable error responses, tests and focused docs.

Out of scope:
- Vision/LLM extraction, Tesseract OCR/geometry matching, Investigator, frontend camera UI, or provider selection.
- Legal interpretation of R1–R4; accepted record kinds remain controlled by the provisional ruleset.
- Demo seeding, retry orchestration and report generation (I.05/I.06).

## Implementation

1. Inspect the current models, migrations, route conventions, settings, dependencies, frontend upload field name and tests before editing.
2. Add a private-storage adapter with server-generated opaque keys; never derive paths from upload filenames. Stage writes and remove staged/final files on transaction failure.
3. Validate MIME allowlist and file signatures/content for PDF, JPEG, PNG and WebP. Enforce 20 MiB/file, 20 MiB aggregate multipart body plus bounded encoding overhead, and 30 PDF pages. Reject corrupt images/PDFs and empty files with stable error codes.
4. Produce one canonical page image per page (EXIF orientation normalized for raster images; PDF rendered at 144 DPI). Store the canonical pixel width/height used later by OCR and overlays. Bound each canonical page to 20 megapixels to limit decompression/render memory. A multipage PDF remains one Invoice.
5. Persist invoice metadata and InvoicePage rows; lock the parent Batch with `SELECT FOR UPDATE`, count existing invoices inside that transaction, and reject any upload that would exceed 20.
6. Implement GET private page retrieval and POST separate check-record upload; do not expose storage paths or public static URLs.
7. Add the request/response models, error envelope, PostgreSQL integration tests, and update validation evidence. No schema migration is required because I.02 already created InvoicePage and CheckRecord.

Open decisions are not silently resolved: no authentication/tenant boundary is introduced; no storage-retention/deletion policy or production object-store is assumed. General upload idempotency header/fingerprint semantics and retention remain open in the “Idempotent mutation contract” row of [Delivery decisions](../../08-delivery-and-open-decisions.md); reconcile that decision before treating upload replay semantics as a product contract.

## Acceptance and test plan

- Valid JPEG/PNG/WebP/PDF accepted; MIME/signature mismatch, unsupported MIME, corrupt content, empty files, over-size files and PDF page overflow rejected with the documented HTTP/error mapping.
- Multi-page PDF creates one Invoice and ordered zero-based InvoicePage rows whose dimensions match the canonical image bytes returned by the private page endpoint.
- Untrusted filenames cannot affect storage paths; files are not reachable via public static routes; private page endpoint checks the invoice/page ownership path and never returns a filesystem path.
- CheckRecords are separate uploads; accepted document-kind presence can later be derived from persisted records (no extraction from invoice body).
- Concurrent PostgreSQL uploads cannot cause a batch to exceed 20; a rejected transaction leaves no rows or orphaned final files.
- Rollback and validation-failure cleanup are tested. Upload idempotency is deliberately not added: the “Idempotent mutation contract” row in [Delivery decisions](../../08-delivery-and-open-decisions.md) leaves general mutation key/fingerprint/retention semantics open. Reconcile that product decision before implementing replay semantics; do not conflate a transport replay with an intentional duplicate invoice.
- Ruff, mypy, focused tests, full pytest, Alembic upgrade/check/downgrade and CI PostgreSQL migration verification pass before merge.

## Execution checklist

- [x] Context and plan recorded before functional edits
- [x] Implement upload, page storage/retrieval and separate CheckRecord endpoint
- [x] Add file safety, rollback cleanup and PostgreSQL cap/concurrency integration tests
- [x] Update API README, upload safety guidance and master task status
- [x] Run PostgreSQL 17 integration and full backend checks (49 tests passed; Ruff, mypy and Alembic upgrade/check passed)
- [x] Open PR #13 and mark it ready for review
- [ ] Complete final code review and merge PR

## Implementation notes

- `POST /api/v1/batches/{batch_id}/invoices` accepts repeated multipart `files` fields, but caps the aggregate request body at 20 MiB plus bounded multipart overhead so a single oversized file cannot be spooled to temporary storage without bound. Larger queues are split across requests. Multipart file/field counts are limited before route execution. It stages and validates all files before taking the Batch row lock. The transaction calls the shared `lock_batch_for_invoice_addition` service, which locks the Batch with `SELECT FOR UPDATE`, counts existing invoices and returns the locked Batch before Invoice/InvoicePage rows are persisted. Canonical page images are PNG at 144 DPI for PDF pages; raster EXIF orientation is applied before dimensions are stored. Synchronous SQLAlchemy operations and file promotion run in a worker thread, not on the ASGI event loop.
- `GET /api/v1/invoices/{invoice_id}/pages/{page_index}` serves canonical page bytes with private/no-store headers. `POST /api/v1/invoices/{invoice_id}/check-records` stores a separate supporting document and metadata. Its row flush, file promotion, refresh and receipt construction happen within one transaction; a failure rolls back the row and removes the promoted file. Supporting PDFs are page-count checked and each page is rendered at the bounded canonical scale to reject unreadable pages. Storage keys are UUID-derived, paths remain server-side, staged writes are removed on validation/transaction failure, and configured public web-root storage is rejected.
- The invoice PDF render path and CheckRecord PDF validation check page dimensions before allocating each bitmap. CheckRecord PDFs are rendered page-by-page at the bounded 144 DPI scale to verify page content without storing derived page images. Raster uploads reject animated WebP rather than silently using one frame. The 20-megapixel ceiling is an implementation resource guard, not a VAT/product rule.
- Authentication, client/tenant authorization, retention/deletion, object storage and general upload idempotency remain explicit non-goals/open decisions. Current private retrieval is a non-public API route but is not authorization-protected; use synthetic data only.

## Validation and handoff

- Environment: Python 3.12.16, PostgreSQL 17 in Docker Compose, using a local-only port override on 127.0.0.1:5433.
- `uv lock --check` and `uv sync --locked --group dev`: passed.
- `uv run ruff check .`: passed.
- `uv run mypy app`: passed; 60 source files checked.
- `uv run alembic upgrade head`: passed. No I.03 schema migration is required because InvoicePage and CheckRecord already exist from I.02.
- `uv run alembic check`: passed; no new upgrade operations detected.
- `tests/test_upload_files.py`: 13 passed.
- Health, metadata and upload focused tests: 20 passed.
- PostgreSQL concurrency test `test_concurrent_uploads_cannot_exceed_batch_cap`: passed independently after changing the test to snapshot the Batch UUID before launching worker threads.
- Previous pre-hardening baseline: full `uv run pytest -q -rs` reported 42 passed in 4.86 seconds. That result predates the current request-limit, transaction, worker-thread and CheckRecord PDF validation changes; it is not evidence for the current branch state.
- Regression tests cover aggregate body-size rejection, invoice and CheckRecord multipart file/field caps, 21-file batch-limit response semantics, and CheckRecord refresh rollback. Latest local verification on 2026-12-04: full pytest reported 49 passed; Ruff, mypy, Alembic upgrade and check passed. GitHub Actions on PR #13: all 5 checks passed. Final diff review remains required before merge.
- Authentication/tenant authorization, retention/deletion policy, production object storage and general upload idempotency remain open decisions. The current private page endpoint is not authorization-protected; use synthetic data only.
