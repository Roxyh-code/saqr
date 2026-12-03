# I.03 — Invoice upload, private storage and page contract

**Owner:** Ibrahim · P0 · **Status:** Pending · **Dependencies:** I.01 and I.02  
**Read:** 26 Backend contract, 02 Lifecycle, 06 API, 07 File safety.

Accept one invoice per multipart file; PDF/JPEG/PNG/WebP; defaults 20 MiB/file, 30 PDF pages, 20 invoices/batch. Validate signature/content, not just extension/MIME. A multipage PDF is one invoice; split PDFs with multiple invoices before upload. Persist InvoicePage with zero-based index, canonical pixel dimensions, private key and MIME. Implement private page streaming and separate R3 CheckRecord upload.

Stage file writes, then lock parent Batch with PostgreSQL SELECT FOR UPDATE; count and insert in one transaction. Share protocol with demo seeding. Enforce scoped idempotency key + request fingerprint; clean staged/orphaned files on rollback.

Acceptance: invalid MIME/signature/oversized/page overflow/corrupt PDF map to errors; overlay dimensions match exact OCR/UI image; concurrent requests cannot exceed 20; retries do not duplicate; files never served publicly; rollback cleanup tested.

Validation: upload unit tests, PostgreSQL concurrent-cap tests, API routes and full backend checks.
