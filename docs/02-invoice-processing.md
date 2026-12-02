# 02 — Invoice processing and lifecycle

> Source: Saqr Technical Design Document v0.1, §4, pp.6–8.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Six visible product steps

![From a photo to a fix request in six steps](assets/six-step-product-workflow.png)

**Figure source:** original PDF, page 6, Figure 2. The product steps are deliberately distinct: Read is not Check, and the agent starts only after deterministic checks produce findings.

1. **Scan** — phone camera captures each invoice or the user uploads a PDF.
2. **Read** — the vision model extracts structured fields; OCR finds where fields appear on the page.
3. **Check** — code runs the four VAT rules and assigns the configured risk level.
4. **Investigate** — the agent calls bounded tools to understand why a finding exists and what action is appropriate.
5. **Saqr reacts** — UI shows the verified field annotation where available, mood and checked explanation; voice is P1.
6. **Fix** — generate a supplier correction draft; the bookkeeper opens it in WhatsApp, copies it, or uses email.

## Backend processing sequence

The processing pipeline should preserve this order:

1. **Capture:** browser takes a camera photo or accepts a PDF. Resize raster images on-device, preserve orientation, and upload with batch/client identifiers.
2. **Create work records:** API validates and stores invoice metadata/file reference, sets `UPLOADED`, and returns invoice IDs immediately.
3. **Extract:** vision model returns typed structured fields. Validate with Pydantic; normalize Arabic digits and whitespace in backend code.
4. **Validate:** recompute line totals, taxable subtotal, VAT and grand total using integer fils. If inconsistent, retry extraction once with validation feedback.
5. **Locate:** OCR returns word-level coordinates. Match extracted fields to OCR spans. Missing or ambiguous matches produce no overlay.
6. **Check:** execute the four deterministic VAT functions. Persist findings, severity, evidence, ruleset version and computed facts.
7. **Investigate:** for each finding, run the bounded agent using read-only tools. Persist each tool call/result in order.
8. **Verify:** validate the action; validate numbers in the explanation and Saqr line against the fact table; retry once, then use a deterministic template.
9. **React:** API computes risk totals and maps invoice state to the Saqr mood; return stable response DTOs.
10. **Fix:** group open findings by supplier and prepare English/Arabic messages. User chooses WhatsApp, copy or email fallback.

## Invoice lifecycle

![Invoice processing lifecycle](assets/invoice-processing-lifecycle.png)

**Figure source:** original PDF, page 7, Figure 3.

| State | Entered when | Next behaviour / user experience |
|---|---|---|
| `UPLOADED` | Upload passed validation and an invoice record exists | Schedule extraction and show received state |
| `EXTRACTING` | Vision extraction is running | Valid response moves to `VALIDATING`; provider/file failure moves to `FAILED` |
| `VALIDATING` | Schema, normalization and arithmetic checks run | After one retry, unusable/inconsistent data moves to `NEEDS_MANUAL_REVIEW`; valid data moves to `CHECKING_RULES` |
| `CHECKING_RULES` | Four pure rule functions execute | Persist outcomes. With findings, proceed to `INVESTIGATING`; with no findings, proceed to `READY` |
| `INVESTIGATING` | Agent investigates findings within tool limits | Move to `READY` after valid bounded result or safe deterministic fallback |
| `READY` | Safe result is ready to display | Show evidence, risk, overlays where located, Saqr reaction and supplier draft |
| `NEEDS_MANUAL_REVIEW` | Extraction/arithmetic cannot be trusted | Explain why no automated conclusion was made; do not invent fields |
| `FAILED` | Technical file/provider processing failure | Show a useful error and retry option where safe |

`NEEDS_MANUAL_REVIEW` is a valid terminal state, not a generic failure.

## Demo processing strategy

**Proposed baseline:** return HTTP `202 Accepted` once invoice records are created, run processing using FastAPI background tasks, and have the client poll batch/invoice status approximately once per second while items remain active.

Polling stops when each invoice reaches `READY`, `NEEDS_MANUAL_REVIEW`, or `FAILED`. Poll the batch summary rather than polling every invoice independently when the batch summary is sufficient.

**Reliability limitation:** FastAPI background tasks are not a durable job queue. If the API process restarts, in-flight work may be lost; stale-processing recovery is an open production concern. Do not describe this as production-grade queue durability.

## Upload constraints

- Maximum 20 invoices per batch.
- Support phone camera images and PDF uploads.
- Resize raster images on-device while preserving readability and orientation.
- Validate supported MIME types and file signatures on the server.
- The PRD/TDD does not specify the maximum bytes or PDF pages. Those limits must be selected and documented before the demo.
- Store files outside the public web root under server-generated storage names.

## Latency target and measurement

Target: no more than 10 seconds from upload acceptance to the first usable Saqr reaction for one representative invoice. Measure pipeline stages independently; do not fabricate partial results just to meet the target.
