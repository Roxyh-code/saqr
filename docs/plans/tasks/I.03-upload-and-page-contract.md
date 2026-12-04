# I.03 — Invoice upload, private storage and page contract

- Task IDs / owner / priority: I.03 / Ibrahim / P0
- Status: In Progress
- Base / working branch / PR: `main` @ `8895a1dd2004c8ed8b2a4cd8dc4cd5e26056b3dc` / `feat/i03-upload-private-storage` / not opened yet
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
- Multipart invoice upload, content/signature validation, bounded reads, PDF page-count validation and canonical page dimensions.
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
3. Validate MIME allowlist and file signatures/content for PDF, JPEG, PNG and WebP. Enforce 20 MiB/file and 30 PDF pages. Reject corrupt images/PDFs and empty files with stable error codes.
4. Produce one canonical page image per page (EXIF orientation normalized for raster images; PDF rendered to a fixed documented scale). Store the canonical pixel width/height used later by OCR and overlays. A multipage PDF remains one Invoice.
5. Persist invoice metadata and InvoicePage rows; lock the parent Batch with `SELECT FOR UPDATE`, count existing invoices inside that transaction, and reject any upload that would exceed 20.
6. Implement GET private page retrieval and POST separate check-record upload; do not expose storage paths or public static URLs.
7. Add the request/response models, error envelope, migration(s), PostgreSQL integration tests, and update validation evidence.

Open decisions are not silently resolved: no authentication/tenant boundary is introduced; no storage-retention/deletion policy or production object-store is assumed. General upload idempotency header/fingerprint semantics and retention need explicit reconciliation with section 13 of the delivery decisions before being treated as a final product contract.

## Acceptance and test plan

- Valid JPEG/PNG/WebP/PDF accepted; MIME/signature mismatch, unsupported MIME, corrupt content, empty files, over-size files and PDF page overflow rejected with the documented HTTP/error mapping.
- Multi-page PDF creates one Invoice and ordered zero-based InvoicePage rows whose dimensions match the canonical image bytes returned by the private page endpoint.
- Untrusted filenames cannot affect storage paths; files are not reachable via public static routes; private page endpoint checks the invoice/page ownership path and never returns a filesystem path.
- CheckRecords are separate uploads; accepted document-kind presence can later be derived from persisted records (no extraction from invoice body).
- Concurrent PostgreSQL uploads cannot cause a batch to exceed 20; a rejected transaction leaves no rows or orphaned final files.
- Rollback, validation failure and duplicate retry cleanup are tested.
- Ruff, mypy, focused tests, full pytest, Alembic upgrade/check/downgrade and CI PostgreSQL migration verification pass.

## Execution checklist

- [x] Context and plan recorded before functional edits
- [ ] Implement and add relevant tests
- [ ] Run applicable checks and inspect diff
- [ ] Update focused docs with actual implementation/evidence
- [ ] Open scoped PR and reconcile master status from actual GitHub state

## Validation and handoff

No functional code has been changed yet. The repository's current source confirms that the upload route modules are empty placeholders and that the 20-invoice cap is not yet enforced. Validation evidence will be added only after commands are run.
