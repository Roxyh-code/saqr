# 06 — Data model, persistence and API

> Source: Saqr Technical Design Document v0.1, §§7–8, pp.13–15.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Persistence baseline

- SQLAlchemy models with UUID identifiers and UTC timestamps.
- SQLite is acceptable for the hackathon demo.
- Keep repository/domain code portable so a managed relational database can replace SQLite later.
- Store invoice files separately; the database stores `file_key`, not raw file bytes.
- Use persistent local volume for demo uploads and an abstraction replaceable with private object storage.

## Entities

| Entity | Important fields | Relationship / notes |
|---|---|---|
| `Client` | `id`, `display_name`, `contact_name`, `contact_whatsapp`, `contact_email`, `created_at` | One client has many batches. For demo this is a label/context, not a full account or tenant model. |
| `Batch` | `id`, `client_id`, `status`, `currency`, `created_at`, `completed_at` | One batch contains up to 20 invoices; demo batch creates eight prepared invoices. |
| `Invoice` | `id`, `batch_id`, `file_key`, `original_filename`, `mime_type`, `page_count`, `status`, `risk_level`, `extracted_data_json`, `input_vat_fils`, `created_at` | One batch has many invoices; keep file outside relational row. |
| `InvoiceFinding` | `id`, `invoice_id`, `rule_id`, `severity`, `status`, `field_key`, `evidence_json`, `source_ref`, `ruleset_version`, `risk_contribution_fils` | One invoice has zero or more findings; P1 status includes `OPEN` and `ACCEPTED`. |
| `AgentRun` | `id`, `invoice_id`, `finding_id`, `status`, `action`, `explanation`, `provider`, `model`, `started_at`, `completed_at` | One run per finding attempt; retain retry/fallback outcome. |
| `AgentToolCall` | `id`, `agent_run_id`, `sequence`, `tool_name`, `arguments_json`, `result_json`, `status`, `duration_ms` | Ordered agent trace; redact sensitive data where possible. |
| `ClientReport` | `id`, `batch_id`, `language`, `body`, `status`, `created_at` | One per batch per language; DRAFT/OPENED/COPIED. |
| `SupplierNote` | `id`, `client_report_id`, `supplier_key`, `finding_ids`, `body` | One per supplier needing action. |
| `FindingAuditEvent` | `id`, `finding_id`, `event_type`, `note`, `created_at` | Append-only audit record for accepted/overridden findings and notes. |

## Relationships

```text
Client 1 ---- * Batch 1 ---- * Invoice 1 ---- * InvoiceFinding
                                                   |             |
                                                   |             +---- * FindingAuditEvent
                                                   +---- * AgentRun ---- * AgentToolCall

Batch 1 ---- * ClientReport 1 ---- * SupplierNote
```

## Data representation rules

- **Money:** integer fils; 1 AED = 100 fils. Never use floating-point money storage.
- **Dates:** invoice date as a date where known; created/updated timestamps in UTC; API timestamps in ISO 8601.
- **Extraction:** versioned JSON snapshot plus normalized columns needed for querying, sorting and evaluation.
- **Bounding boxes:** page index, normalized `x/y/width/height`, `field_key`, and match confidence.
- **Source provenance:** every legal-rule finding stores `ruleset_version` and source reference. Product owner must review final source references.
- **File storage:** persist `file_key` in DB, store content outside the public web root.

## API conventions

- JSON REST API under `/api/v1`.
- Upload endpoints use `multipart/form-data`.
- Other requests/responses use JSON.
- Stable request/response DTOs; consistent error envelope.
- Do not expose raw provider responses, stack traces or prompt contents in API errors.
- Include a request ID to correlate public errors with sanitized server logs.

## Proposed endpoint inventory

Paths below are relative to `/api/v1`.

| Method | Path | Purpose | Priority |
|---|---|---|---|
| `POST` | `/clients` | Create client label/context | P0 |
| `POST` | `/batches` | Create batch for a client | P0 |
| `POST` | `/batches/{batch_id}/demo` | Create/process eight-invoice demo batch | P0 |
| `POST` | `/batches/{batch_id}/invoices` | Upload photos/PDFs; return created IDs and `202` | P0 |
| `GET` | `/batches/{batch_id}` | Batch progress, invoice summaries and API-computed VAT-at-risk total | P0 |
| `GET` | `/invoices/{invoice_id}` | Extraction, findings, fields, boxes, verified Saqr line and facts | P0 |
| `GET` | `/invoices/{invoice_id}/trace` | Ordered agent tool trace | P1 |
| `POST` | `/findings/{finding_id}/accept` | Accept finding with note and recalculate risk | P1 |
| `GET` | `/batches/{batch_id}/report` | Get client report and supplier notes | P0 |
| `POST` | `/batches/{batch_id}/report/generate` | Generate/regenerate EN/AR client report from verified findings | P0 |
| `GET` | `/batches/{batch_id}/export.csv` | Download CSV | P2 |

## Example: upload accepted

```http
HTTP/1.1 202 Accepted
Content-Type: application/json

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

Illustrative only; values shown are sample data, not expected output for every batch.

```json
{
  "id": "<uuid>",
  "status": "PROCESSING",
  "progress": { "total": 8, "ready": 3, "manual_review": 0, "failed": 0 },
  "vat_at_risk_fils": 1245000,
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

## Example: API error envelope

```json
{
  "error": {
    "code": "UPLOAD_TYPE_NOT_ALLOWED",
    "message": "Upload a supported image or PDF file.",
    "request_id": "<uuid>"
  }
}
```

## Contract design notes

- Keep rule findings and agent recommendations separate.
- Prefer stable DTOs instead of exposing provider-specific response shapes.
- The `line_verified` property is a trust signal: do not return/display raw unchecked text as if it were safe.
- `vat_at_risk_fils` is computed by the API and expressed in integer fils.
- Exact endpoint naming/response details are proposed by the TDD and should be reconciled with the actual repository before implementation.
