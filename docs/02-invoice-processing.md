# 02 — Invoice processing and lifecycle

> **Design basis:** The approved product flow and the current invoice/report contracts in this documentation set. The report recipient is always the client finance contact; supplier notes are content the client may forward.

## User-facing screen sequence

The approved UI order is documented in [`00-product-context.md`](00-product-context.md) and [`03-frontend-and-experience.md`](03-frontend-and-experience.md). The main sequence is:

```mermaid
flowchart TD
  A[1 Welcome] --> B[2 Choose client]
  B --> C[3 Scan]
  C --> D[4 Batch in progress]
  D --> E[5 Invoice detail]
  E --> F[6 Batch results]
  F --> G[7 Report to client]
  G --> H[8 WhatsApp to client]
  C -. camera blocked .-> C2[3b Camera blocked: re-enable or upload]
  E -. extraction or totals uncertain .-> E2[5b Needs review: retake or check manually]
  C2 --> C
  E2 --> D
```

`3b Camera blocked` and `5b Needs review` are recovery/alternate states, not additional mandatory happy-path steps. The approved eight-screen flow is also captured in [`00-product-context.md`](00-product-context.md) and [`03-frontend-and-experience.md`](03-frontend-and-experience.md).

## Six backend processing stages

The processing pipeline preserves the separation between reading, deterministic checking and agent investigation:

1. **Capture:** browser takes a camera photo through the live viewfinder for the demo, or accepts an uploaded image/PDF. Resize raster images on-device, preserve orientation, and upload with batch/client identifiers. The native camera picker is the fallback if live camera support is unreliable.
2. **Create work records:** API validates and stores invoice metadata/file reference, sets `UPLOADED`, and returns invoice IDs.
3. **Extract and validate:** vision model returns typed structured fields. Validate with Pydantic; normalize Arabic digits and whitespace in backend code; recompute line totals, taxable subtotal, VAT and grand total using integer fils. Retry extraction once with validation feedback.
4. **Locate and check:** OCR returns word-level coordinates; match extracted fields to OCR spans. Missing/ambiguous matches produce no overlay. Then execute the four deterministic VAT functions and persist findings, severity, evidence, ruleset version and computed facts.
5. **Investigate, verify and react:** for each finding, run the bounded read-only agent. Validate its action and numeric claims against the fact table; retry once, then use a deterministic template. API computes risk totals and maps the invoice/batch state to Saqr's mood.
6. **Report to client:** group eligible open findings by normalized supplier identity. Generate one client summary per batch and language for the client's finance contact, with one forward-ready `SupplierNote` per supplier that needs action. The user opens WhatsApp or email to the client contact, or copies the report. The client—not Saqr—passes supplier notes onward. The exact composition of the prefilled WhatsApp text is an open decision; see [`08-delivery-and-open-decisions.md`](08-delivery-and-open-decisions.md).

## Client report inclusion policy

| Finding/action | Client summary | Supplier note |
|---|---|---|
| Supplier must reissue/correct an invoice | Include the supplier, affected invoice(s), issue and requested action | Include a short forward-ready note |
| Supplier must provide a supporting document | Include the supplier, affected invoice(s), missing document and requested action | Include a short forward-ready note |
| Possible duplicate | Mention as excluded from the claim/review result | Do not create a note |
| Needs bookkeeper judgment | Exclude; route back to the bookkeeper | Do not create a note |
| `NEEDS_MANUAL_REVIEW` invoice | Exclude; keep in the batch review UI | Do not create a note |
| Clear invoice / no open finding | Exclude | Do not create a note |

Only verified invoice/finding fields may populate report templates. Duplicate wording must say it was excluded; it must not ask a supplier to reissue anything. Manual-review and bookkeeper-judgment items must never leak into supplier notes.

## Invoice lifecycle

| State | Entered when | Next behaviour / user experience |
|---|---|---|
| `UPLOADED` | Upload passed validation and an invoice record exists | Show received/waiting state |
| `EXTRACTING` | Vision extraction is running | Valid response moves to `VALIDATING`; provider/file failure moves to `FAILED` |
| `VALIDATING` | Schema, normalization and arithmetic checks run | After one retry, unusable/inconsistent data moves to `NEEDS_MANUAL_REVIEW`; valid data moves to `CHECKING_RULES` |
| `CHECKING_RULES` | Four pure rule functions execute | Persist outcomes. With findings, proceed to `INVESTIGATING`; with no findings, proceed to `READY` |
| `INVESTIGATING` | Agent investigates findings within tool limits | Move to `READY` after valid bounded result or safe deterministic fallback |
| `READY` | Safe result is ready to display | Show evidence, risk, overlays where located, Saqr reaction and checked explanation |
| `NEEDS_MANUAL_REVIEW` | Extraction/arithmetic cannot be trusted | Explain why no automated conclusion was made; offer retake/manual check; exclude from client report |
| `FAILED` | Technical file/provider processing failure | Show a useful error and retry option where safe |

`NEEDS_MANUAL_REVIEW` is a valid terminal state, not a generic failure. Batch report generation is a separate operation after invoice review; it must not be treated as an invoice lifecycle state.

## Client report lifecycle

- A batch can have one `ClientReport` per language (`en` and `ar`).
- Each report starts as `DRAFT`.
- Opening the WhatsApp/email handoff marks it `OPENED`; copying marks it `COPIED`.
- These states mean the local handoff was opened/copied; they do **not** mean the client received or sent anything.
- There is no `SENT` state and no automated delivery integration.
- Each report owns zero or more `SupplierNote` records, one per normalized supplier that needs supplier action.

## Demo processing strategy

**Proposed baseline:** return HTTP `202 Accepted` once invoice records are created, run processing using FastAPI background tasks, and have the client poll batch/invoice status approximately once per second while items remain active.

Polling stops when each invoice reaches `READY`, `NEEDS_MANUAL_REVIEW`, or `FAILED`. Poll the batch summary rather than polling every invoice independently when the batch summary is sufficient.

**Reliability limitation:** FastAPI background tasks are not a durable job queue. If the API process restarts, in-flight work may be lost; stale-processing recovery is an open production concern. Do not describe this as production-grade queue durability.

## Upload constraints

- Maximum 20 invoices per batch.
- Support phone camera images and PDF uploads.
- Live viewfinder is the demo preference; keep PDF upload visible on the scan screen.
- If camera permission is denied or the live camera is unsupported, show the `Camera blocked` recovery screen with re-enable guidance and a working upload alternative.
- Resize raster images on-device while preserving readability and orientation.
- Validate supported MIME types and file signatures on the server.
- The product requirements do not specify maximum file bytes or PDF pages. Those limits must be selected and documented before the demo.
- Store files outside the public web root under server-generated storage names.

## Latency target and measurement

Target: no more than 10 seconds from upload acceptance to the first usable Saqr reaction for one representative invoice. Measure pipeline stages independently; do not fabricate partial results just to meet the target.
