# 06 — Data model, persistence and API

> **Design basis:** The current persistence and API contracts. The active reporting model is `ClientReport` with child `SupplierNote` records; `SupplierMessage` is not part of the target design.

> The 2 December product decisions are incorporated in the maintained focused documents. Remaining report-generation and legal-interpretation choices are tracked in [08](08-delivery-and-open-decisions.md); this document owns the data and API inventory.

## Persistence baseline

- SQLAlchemy models with UUID identifiers and UTC timestamps.
- PostgreSQL is the only supported database in local development, CI and deployment.
- Use SQLAlchemy 2.x, UUID primary keys, UTC timestamps, PostgreSQL JSONB and Alembic-managed migrations.
- Use postgresql+psycopg URLs through DATABASE_URL; SQLite fallback is not supported.
- Store invoice files separately; the database stores `file_key`, not raw file bytes.
- Use persistent local volume for demo uploads and an abstraction replaceable with private object storage.

## Entities

| Entity | Important fields | Relationship / notes |
|---|---|---|
| `Client` | `id`, `display_name`, `contact_name`, `contact_whatsapp`, `contact_email`, `created_at` | One client has many batches. Contact fields identify the client's finance contact (the report recipient), never a supplier contact. |
| `Batch` | `id`, `client_id`, enum `status`, `currency`, `created_at`, `completed_at`, `demo_seed_version` | One batch contains up to 20 invoices; demo batch creates eight prepared invoices. |
| `Invoice` | `id`, `batch_id`, file metadata, enum `status`, derived `risk_level`, `extracted_data_json`, nullable `input_vat_fils`, normalized `supplier_key`, `current_attempt_id`, timestamps | One batch has many invoices; keep file outside relational row. |
| `InvoiceFinding` | `id`, `invoice_id`, `rule_id`, `severity`, `status`, `field_key`, `message`, `message_template_id`, `boxes_json` (JSONB), `evidence_json`, `source_ref`, `ruleset_version` | One invoice has zero or more findings; P1 status includes `OPEN` and `ACCEPTED`. |
| `AgentRun` | `id`, `invoice_id`, `finding_id`, `status`, `action`, `explanation`, `provider`, `model`, `saqr_mood`, `saqr_line`, `line_verified`, `template_id`, `fact_refs_json` (JSONB), timestamps | One run per finding attempt; retain retry/fallback outcome and checked display contract. |
| `AgentToolCall` | `id`, `agent_run_id`, `sequence`, `tool_name`, `arguments_json`, `result_json`, `status`, `duration_ms` | Ordered agent trace; redact sensitive data where possible. |
| `InvoicePage` | `id`, `invoice_id`, `page_index`, `width_px`, `height_px`, `file_key`, `mime_type` | Canonical page dimensions for viewer/OCR overlays; unique invoice/page. |
| `CheckRecord` | `id`, `invoice_id`, `file_key`, file metadata, `document_kind`, `review_status`, `created_at` | Separately uploaded supporting evidence consumed by R3; presence is not legal sufficiency. |
| `ProcessingAttempt` | `id`, `invoice_id`, `attempt_number`, `status`, `started_at`, `heartbeat_at`, `finished_at`, `retry_of_id`, `error_code` | B.05 attempt ownership, heartbeat, retry and stale-result rejection. |
| `IdempotencyRecord` | `id`, `client_id`, `operation`, `scope_resource_id`, `key`, `request_fingerprint`, `resource_id`, `status`, `expires_at` | Unique (`client_id`, `operation`, `scope_resource_id`, `key`); report events scope by report ID. Conflicting reuse is rejected. |
| `ReportStatusEvent` | `id`, `client_report_id`, `event_type`, `idempotency_key`, `created_at` | Append-only OPENED/COPIED telemetry; never sent/delivered event. |
| `ClientReport` | `id`, `batch_id`, `language`, `body`, `status` (`DRAFT` / `OPENED` / `COPIED`), `template_id`, `created_at` | One per batch per language; unique constraint on (`batch_id`, `language`). Addressed to the client's finance contact. |
| `SupplierNote` | `id`, `client_report_id`, `supplier_key`, `finding_ids`, `body`, `template_id` | One per supplier that needs supplier action under a report; unique constraint on (`client_report_id`, `supplier_key`). Client forwards it if appropriate. |
| `FindingAuditEvent` | `id`, `finding_id`, `event_type`, `note`, `created_at` | Append-only audit record for accepted/overridden findings and notes. |

`finding_ids` is the list of finding identifiers represented by the note. Persist it using the repository's chosen typed/relational representation; do not lose the logical link between a note and its source findings.

## Relationships

```text
Client 1 ---- * Batch 1 ---- * Invoice 1 ---- * InvoiceFinding
                                                   |             |
                                                   |             +---- * FindingAuditEvent
                                                   +---- * AgentRun ---- * AgentToolCall

Batch 1 ---- * ClientReport 1 ---- * SupplierNote
```

The relationship above replaces `Batch 1 ---- * SupplierMessage`. A `SupplierNote` belongs to a `ClientReport`, not directly to a batch; this preserves language, report status and client-report context.

## Data representation and constraints

- **Money:** integer fils; 1 AED = 100 fils. Never use floating-point money storage.
- **Dates:** invoice date as a date where known; created/updated timestamps in UTC; API timestamps in ISO 8601.
- **Extraction:** versioned JSON snapshot plus normalized columns needed for querying, sorting and evaluation.
- **Bounding boxes:** page index, normalized `x/y/width/height`, `field_key`, and match confidence.
- **Source provenance:** every legal-rule finding stores `ruleset_version` and source reference. Product owner must review final source references.
- **File storage:** persist `file_key` in DB, store content outside the public web root.
- **Client contact:** `contact_name`, `contact_whatsapp` and `contact_email` belong to `Client`; never store supplier destination details on `SupplierNote` for the purpose of delivery.
- **Report uniqueness:** at most one current report per (`batch_id`, `language`); regeneration must update or explicitly replace the existing report according to an agreed policy, never silently create duplicates.
- **Supplier-note uniqueness:** at most one note per (`client_report_id`, normalized `supplier_key`), containing all eligible findings for that supplier in that report.
- **Report status:** only `DRAFT`, `OPENED`, `COPIED`. These indicate local user actions, not actual delivery. Do not add `SENT` without a separate approved delivery integration.

## Processing identity and consistency (proposed)

B.05 requires operation identity and atomic uniqueness for retried mutations, attempt identity for stale-result rejection, and report uniqueness; see [02](02-invoice-processing.md#idempotency-and-pipeline-recovery). B.02 run events, B.03 role-bound fact references and B.04 budget usage are internal persistence contracts; choose concrete columns/schema with the backend owner. Do not expose raw model requests, private prompts or unrestricted traces. General mutation endpoints still need operation-specific header, conflict, retention and recovery decisions. The report-event endpoint is the exception: its `Idempotency-Key`, scope, replay and conflict semantics are normative in [26](26-backend-execution-contract.md).

## API conventions

- JSON REST API under `/api/v1`.
- Upload endpoints use `multipart/form-data`.
- Invoice uploads allow repeated `files` parts, but the current backend limits the aggregate multipart request body to 20 MiB plus bounded encoding overhead, in addition to the 20 MiB per-file limit. Clients split larger file queues across multiple requests; the batch-level 20-invoice cap is enforced transactionally by PostgreSQL.
- Other requests/responses use JSON.
- Stable request/response DTOs; consistent error envelope.
- Do not expose raw provider responses, stack traces or prompt contents in API errors.
- Include a request ID to correlate public errors with sanitized server logs.

## Endpoint inventory

Paths below are relative to `/api/v1`.

| Method | Path | Purpose | Priority |
|---|---|---|---|
| `GET` | `/clients` | List recent/available clients for Choose client | P0 (supporting endpoint required by the screen) |
| `POST` | `/clients` | Create client and save finance-contact fields | P0 |
| `POST` | `/batches` | Create batch for a client | P0 |
| `POST` | `/batches/{batch_id}/demo` | Create/process eight-invoice demo batch | P0 |
| `POST` | `/batches/{batch_id}/invoices` | Upload photos/PDFs; return created IDs and `202` | P0 |
| `GET` | `/batches/{batch_id}` | Batch progress, invoice summaries and API-computed VAT-at-risk total | P0 |
| `GET` | `/invoices/{invoice_id}` | Extraction, findings, fields, boxes, verified Saqr line and facts | P0 |
| `GET` | `/invoices/{invoice_id}/trace` | Ordered agent tool trace | P1 |
| `POST` | `/findings/{finding_id}/accept` | Accept finding with note and recalculate risk | P1 |
| `GET` | `/batches/{batch_id}/report?language=en` | Retrieve the selected language report, including supplier notes | P0 |
| `POST` | `/batches/{batch_id}/report/generate` | Generate/regenerate report(s) from eligible verified findings; exact per-language versus dual-language request/response remains open | P0 |
| `GET` | `/batches/{batch_id}/export.csv` | Download CSV | P2 |

Additional endpoints required by [26](26-backend-execution-contract.md): GET /invoices/{invoice_id}/pages/{page_index} (private page retrieval), POST /invoices/{invoice_id}/check-records (R3 evidence), POST /invoices/{invoice_id}/retry (retryable FAILED only), and POST /reports/{report_id}/events (OPENED/COPIED local actions).

The message endpoints are explicitly renamed:

| Old endpoint | New endpoint |
|---|---|
| `GET /batches/{id}/messages` | `GET /batches/{id}/report` |
| `POST /batches/{id}/messages/generate` | `POST /batches/{id}/report/generate` |

Persist report-local `OPENED` and `COPIED` actions through `POST /reports/{report_id}/events`. Send an `Idempotency-Key` header and a JSON body containing `event_type: OPENED | COPIED`. Events are append-only; report status never moves backwards. See [26](26-backend-execution-contract.md) for the complete request, response and replay contract. These events never indicate message delivery.

## Upload response example

The upload endpoint returns `202 Accepted` after invoice records are created; processing may continue asynchronously.

```http
HTTP/1.1 202 Accepted
Content-Type: application/json
```

```json
{
  "batch_id": "<uuid>",
  "accepted": 2,
  "invoices": [
    { "id": "<uuid>", "status": "UPLOADED" },
    { "id": "<uuid>", "status": "UPLOADED" }
  ]
}
```

## Example: batch response shape

Illustrative response; the VAT-at-risk amount is computed by the API in integer fils.

```json
{
  "id": "<uuid>",
  "status": "PROCESSING",
  "progress": { "total": 8, "ready": 3, "manual_review": 0, "failed": 0 },
  "vat_at_risk_fils": 1245000,
  "vat_at_risk_unquantified_invoice_count": 1,
  "currency": "AED",
  "invoices": [
    {
      "id": "<uuid>",
      "invoice_number": "INV-003",
      "status": "READY",
      "risk_level": "HIGH",
      "input_vat_fils": 125000
    }
  ]
}
```

## Example: invoice detail response shape

Illustrative response. `line_verified` must be true only when the displayed Saqr line has passed the server-side number guard.

```json
{
  "id": "<uuid>",
  "status": "READY",
  "extraction": { "supplier": {}, "buyer": {}, "totals": {} },
  "findings": [
    {
      "id": "<uuid>",
      "rule_id": "R1_REQUIRED_DETAILS",
      "severity": "HIGH",
      "status": "OPEN",
      "field_key": "supplier.trn",
      "message": "Supplier TRN requires review.",
      "boxes": [
        { "page": 0, "x": 0.42, "y": 0.18, "width": 0.20, "height": 0.025 }
      ]
    }
  ],
  "saqr": { "mood": "alarmed", "line": "...", "line_verified": true }
}
```

## Error envelope

```json
{
  "error": {
    "code": "UPLOAD_TYPE_NOT_ALLOWED",
    "message": "Upload a supported image or PDF file.",
    "request_id": "<uuid>"
  }
}
```

Do not expose stack traces, raw provider responses, or prompt contents in public errors. Include a request ID so the team can correlate a user-visible failure with sanitized server logs.

## Example: client request shape

Illustrative request for the client record; contact fields identify the report recipient.

```json
{
  "display_name": "Example Trading LLC",
  "contact_name": "Finance Manager",
  "contact_whatsapp": "+9715XXXXXXXX",
  "contact_email": "finance@example.invalid"
}
```

The example contact values are placeholders only. The API must not infer or fabricate a contact. Confirm validation rules and whether each channel is optional or required before finalizing the schema.

## Example: candidate response to report generation

This illustrative candidate response is for `POST /batches/{batch_id}/report/generate`, which creates the English and Arabic reports. The exact request and response DTOs remain proposed implementation details. `GET /batches/{batch_id}/report?language=en` retrieves only the selected-language report. Values and wording below are sample data only.

```json
{
  "batch_id": "<uuid>",
  "client": {
    "id": "<uuid>",
    "display_name": "Example Trading LLC",
    "contact_name": "Finance Manager",
    "contact_whatsapp": "+9715XXXXXXXX",
    "contact_email": "finance@example.invalid"
  },
  "reports": [
    {
      "id": "<uuid>",
      "language": "en",
      "body": "Please review the following invoice issues...",
      "status": "DRAFT",
      "created_at": "2026-12-02T12:00:00Z",
      "supplier_notes": [
        {
          "id": "<uuid>",
          "supplier_key": "normalized-supplier-key",
          "finding_ids": ["<finding-uuid>"],
          "body": "Please reissue invoice ... with the corrected tax details."
        }
      ]
    },
    {
      "id": "<uuid>",
      "language": "ar",
      "body": "...",
      "status": "DRAFT",
      "created_at": "2026-12-02T12:00:00Z",
      "supplier_notes": [
        {
          "id": "<uuid>",
          "supplier_key": "normalized-supplier-key",
          "finding_ids": ["<finding-uuid>"],
          "body": "يرجى إعادة إصدار الفاتورة ... ببيانات ضريبية مصححة."
        }
      ]
    }
  ]
}
```

The client report and supplier notes must be generated from verified facts and pass the number guard. The English and Arabic examples represent the same eligible finding in localized text. `supplier_notes` is a child collection in this proposed response shape for convenient rendering; persistence remains `ClientReport 1 ---- * SupplierNote`. WhatsApp prefill uses `ClientReport.body` once. Its server-side composition is unresolved; keep supplier-note records separately visible and never append them again.

## Existing response contracts remain

The upload, batch, invoice and error response examples above are illustrative. Keep these invariants:

- `vat_at_risk_fils` is computed by the API and expressed in integer fils.
- `line_verified` is a trust signal: never return/display raw unchecked text as if it were safe.
- Keep rule findings and agent recommendations separate.
- Prefer stable DTOs instead of exposing provider-specific response shapes.

## Repository reconciliation — snapshot reviewed 2 December 2026

The files in this repository snapshot are not yet proof of the new report flow being implemented:

- `api/app/api/v1/router.py` currently registers only `/health`; the client/batch/invoice/finding route modules are placeholders or empty. The legacy message route is also an empty placeholder.
- The old report implementation names remain only as empty placeholders: `api/app/api/v1/messages.py`, `api/app/models/supplier_message.py`, and `api/app/services/messaging.py`. The approved target replacements are `api/app/api/v1/reports.py`, `api/app/models/client_report.py`, `api/app/models/supplier_note.py`, and `api/app/services/client_report.py`. Replace or remove the old placeholders as part of implementation; do not build new code against `SupplierMessage`. The reviewed backend scaffold baseline was c6be24b50afb524fa40a84f2e5f54f57fce683d8; re-scan before each implementation task.
- The new report schema modules should be `api/app/schemas/client_report.py` and `api/app/schemas/supplier_note.py`; the `Client` model/schema must add `contact_name`, `contact_whatsapp`, and `contact_email`.
- `web/src/app/` contains Welcome, client selection (`/clients`), client creation (`/clients/new`) the initial batch progress route (`/batches/[batchId]`) and the development component preview. Client list/create and demo entry use the provisional frontend API boundary; exact live DTO/validation and demo identity agreement remain open. The scanner route supports local capture, permission recovery and explicit multipart upload through the provisional API; backend live integration, full progress/results and report features remain pending. See `03-frontend-and-experience.md` for the route mapping and `19-frontend-api-contract.md` for the current client-list contract.

This section distinguishes **approved target contracts** from the current code state. Re-scan the repository before implementation because code may have advanced after this snapshot.
