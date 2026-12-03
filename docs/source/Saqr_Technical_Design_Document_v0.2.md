---
title: "Saqr — Technical Design Document"
subtitle: "Implementation blueprint for the invoice-audit experience"
author: "Saqr Product Engineering"
date: "2 December 2026"
version: "0.2"
programme: "Zyrelyx Global AI Hackathon, 1–7 December 2026"
---

**Document version:** 0.2 — 2 December 2026 product decisions incorporated\
**Programme:** Zyrelyx Global AI Hackathon, 1–7 December 2026\
**Status:** Historical source snapshot; superseded on 3 December 2026 by the maintained PostgreSQL backend contract

> **Design intent**\
> Build a mobile-first path from invoice capture to deterministic VAT checks, bounded AI investigation, a verified Saqr reaction, and a client-facing report that the bookkeeper can open in WhatsApp or email. The client receives the summary and forwards the prepared supplier notes. Saqr never contacts suppliers and never sends messages automatically.

> **Historical snapshot notice (3 December 2026):** This v0.2 source document is retained for provenance. Its SQLite references are superseded. PostgreSQL is the only supported database for local development, CI and deployment. Follow maintained docs/06-data-model-and-api.md, docs/07-quality-security-and-deployment.md and docs/26-backend-execution-contract.md for current persistence requirements.

This document translates the supplied Saqr PRD, concept brief, and 2 December product decisions into a buildable system design. It is not tax advice and does not replace verification of VAT rules against applicable UAE authority sources.

\newpage

# Contents

1. **Executive summary** — Architecture decisions, product goals, and demo acceptance gates.
2. **Scope and delivery boundary** — P0, P1, and P2 implementation scope.
3. **System architecture** — Runtime components and external integrations.
4. **Processing workflow** — Invoice lifecycle, asynchronous processing, and client-report generation.
5. **Frontend design** — Approved screen flow, client state, Saqr component, and field overlays.
6. **Backend design** — Pipeline, VAT rules, investigator agent, number guard, and client reports.
7. **Data model and persistence** — Entities, relationships, contact fields, reports, notes, and money representation.
8. **API contract** — Proposed versioned REST endpoints and key payload shapes.
9. **Reliability, security, and performance** — Validation, failure behaviour, privacy, and performance.
10. **Testing and evaluation** — Unit, integration, UI, report, and 30-invoice evaluation plan.
11. **Deployment and configuration** — Hosting, environment configuration, and quality checks.
12. **Build plan and delivery gates** — Ownership mapping, implementation order, and definition of done.
13. **Open decisions and risks** — Unresolved legal, product, integration, and production concerns.

## How to read design statements

This is an implementation document, not a rewrite of the product brief. It defines component boundaries, processing sequence, data contracts, persistence model, API surface, safeguards, deployment shape, and test strategy. The 2 December decisions supersede older supplier-message, screen-flow, and Saqr-mood descriptions wherever they differ.

- **PRD requirement** means behaviour stated in the supplied product brief.
- **Approved 2 December decision** means the product decision captured in the 2 December update and treated as authoritative in this version.
- **Proposed implementation** is a concrete technical recommendation added to make the brief buildable; it is not automatically an additional product decision.
- **Open decision** means the source material does not provide enough information to finalize the choice.
- **Illustrative example** means sample values must not be hard-coded as production truth.

\newpage

# 1. Executive summary

Saqr is a mobile web application for bookkeepers serving small UAE businesses. A bookkeeper creates or chooses a client, creates a batch, captures or uploads invoices, and receives a per-invoice result. The system extracts typed invoice fields, validates arithmetic, applies four deterministic VAT checks, investigates findings with a bounded agent, validates every generated number against server-computed facts, and presents the result through Saqr. **The final action is a WhatsApp summary to the client's finance contact, listing which supplier needs to fix what, with a forward-ready note for each supplier.** The client—not the bookkeeper through Saqr—passes the relevant note to each supplier.

## 1.1 Recommended architecture

- **Frontend:** Next.js + TypeScript + Tailwind CSS; Framer Motion for Saqr state transitions. The interface is mobile-first and supports a live camera viewfinder, camera-picker fallback, and PDF upload.
- **Backend:** FastAPI + Pydantic + SQLAlchemy; SQLite for the hackathon demo. Keep business logic in independently testable Python modules.
- **AI extraction and investigation:** one provider wrapper for vision, structured output, and tool calling. Provider choice remains configurable.
- **Field geometry:** Tesseract OCR with English and Arabic word coordinates, matched to extracted field values. A cloud OCR fallback is an explicit quality contingency.
- **Voice:** ElevenLabs multilingual TTS is P1. Spoken audio must be generated from the same checked line shown in the UI.
- **Client reporting:** deterministic report templates create one `ClientReport` per batch and language, with child `SupplierNote` records for suppliers whose findings require action.
- **Delivery:** Vercel frontend and a persistent FastAPI service on Render, Railway, or Fly. SQLite and uploaded files must live on persistent storage for a stable demo.

## 1.2 Non-negotiable engineering boundaries

| Boundary | Implementation rule |
|---|---|
| Rules are deterministic | The four VAT checks are pure Python functions. The LLM does not decide whether a rule passed. |
| AI is advisory | The investigator may explain a finding and select a permitted action; it cannot modify the finding or its severity. |
| Numbers are server-owned | VAT totals, risk amounts, thresholds, and supplier identifiers come from validated facts, not free-form model arithmetic. |
| No false image annotations | Draw a field box only when the OCR-to-field match is sufficiently unambiguous. Otherwise show the finding without a box. |
| Manual review is valid | Failed extraction or inconsistent totals must degrade to “needs manual review”, not fabricated fields. |
| Findings are review flags | The UI must explain that results are flags for review, not tax advice. |
| The client is the message recipient | Saqr prepares a report for the client's finance contact. It never sends to suppliers or sends automatically. |
| Supplier notes are forward-ready content | Notes are prepared for the client to forward; the client controls whether and when to contact a supplier. |
| Report numbers are guarded | Every numeric statement in the client summary and every supplier note must pass the same server-side number guard. |

## 1.3 Demo acceptance gates

| Measure | Target from PRD | How to measure |
|---|---:|---|
| Rule accuracy | At least 95% per rule | Run the labelled 30-invoice evaluation set; report accuracy per rule. |
| Agent action quality | At least 85% correct | Compare the selected fixed action with the labelled expected action for each evaluated finding. |
| Unsupported numeric claims | 0 | Check numeric tokens in agent explanation, Saqr line, client report, and supplier notes against computed facts. |
| Photo-to-reaction latency | At most 10 seconds | Measure from upload acceptance to the first usable Saqr reaction for one invoice. |
| Live demo | End-to-end on a phone from a public URL | Exercise capture, result, trace, counter, client report, and WhatsApp/copy actions on a real mobile browser. |

# 2. Scope and delivery boundary

## 2.1 P0 — must ship

| ID | Capability | Implementation requirement |
|---|---|---|
| F1 | Batch setup | Create a batch for one client. “Load demo batch” inserts eight prepared invoices. |
| F2 | Capture | Phone camera photo or PDF upload; maximum 20 invoices per batch; resize images on-device before upload. The demo target is a live viewfinder with a scan line, subject to the fallback decision in §13. |
| F3 | Extraction | Vision LLM returns typed fields. Normalize Arabic digits in code, validate sums, retry once, then route to manual review. |
| F4 | Field highlights | Draw boxes around located problem fields using OCR word positions matched to extracted values. Never draw a guessed box. |
| F5 | Four VAT rules + risk | Required details; VAT arithmetic; AED 10,000+ purchase check record; possible duplicate. Pure functions and config-driven thresholds/sources. |
| F6 | Investigator agent | For each finding, call no more than five tools, return one action from a fixed set and a short explanation, and log every call. |
| F7 | Number check | Verify every number in agent text, Saqr text, client report, and supplier notes against computed facts. Retry once; then use a deterministic template. |
| F8 | VAT-at-risk counter | Sum input VAT for high- and medium-risk invoices; update as each invoice finishes. |
| F9 | Saqr reactions | Mood follows invoice and batch state; one short line per invoice; use the checked explanation. Include welcome wave, idle blink, and all-clear celebrate states. |
| F10 | Client report | Generate one client-facing summary per batch and language (English or Arabic), grouped by normalized supplier identity, with a forward-ready note for each supplier that needs action. Open WhatsApp to the client's finance contact; keep Copy and email fallbacks. Saqr never contacts suppliers. |
| F11 | Test invoices + evaluation | Generate English and bilingual invoices with injected issues and known answers; report accuracy per rule and agent action. |

## 2.2 P1 — after the core loop is stable

| ID | Capability | Implementation requirement |
|---|---|---|
| F12 | Saqr voice | TTS in English or Arabic. Generate audio from the checked UI line and cache it per invoice. |
| F13 | Agent trace view | Show tool calls in order with results, one by one while the agent runs. Polling or streaming is acceptable. |
| F14 | Live scan line | Animated scan frame and progress text, e.g. “Invoice 3 of 8 — Saqr is reading…”. The live viewfinder itself is part of the updated demo proposal; see §13. |
| F15 | Override | Bookkeeper accepts a finding with a note; its risk contribution is removed when no qualifying open finding remains, and the action is retained in an audit log. |

## 2.3 P2 — only if capacity remains

| ID | Capability | Implementation requirement |
|---|---|---|
| F16 | Forger vs Saqr | Fox agent generates adversarial invoices; live score shows caught/missed examples and why each miss occurred. |
| F17 | Export | Download batch results as CSV. |

> **Scope guard**\
> Do not build authentication, multi-tenant administration, a tax filing workflow, automatic supplier sending, or a production-grade job queue unless the team explicitly adds them. Saqr's WhatsApp action is user-initiated click-to-chat to the **client contact**, not delivery to a supplier and not a WhatsApp Business API integration.

# 3. System architecture

The system is split into a mobile web client, a FastAPI application, deterministic processing modules, persistence, and external AI/OCR/voice services. The browser communicates with the API over HTTPS; provider credentials stay on the server. Report composition is a backend responsibility: the browser previews the saved client-facing report and its individual supplier notes, then opens a user-controlled communication app.

![Updated logical architecture](../assets/architecture-v0.2.png){ width=6.4in }

*Figure 1. Revised logical architecture. WhatsApp and email are user-initiated client-side actions; they are not server-to-supplier integrations.*

## 3.1 Component responsibilities

| Component | Responsibility | Must not |
|---|---|---|
| Next.js web app | Capture/upload, client selection, batch progress, invoice detail, overlays, Saqr reactions, language selection, client report preview, and supplier-note copy actions. | Contain provider secrets, decide VAT correctness, or initiate supplier contact / message delivery. |
| FastAPI API | Validate requests, create records, orchestrate processing, generate reports, and return stable response DTOs. | Expose raw provider responses as the public API contract. |
| Extraction adapter | Send invoice image/PDF to a vision-capable LLM and parse structured output into Pydantic models. | Treat unvalidated model output as final facts. |
| OCR adapter | Return recognized words and page-relative positions for field highlighting. | Create field boxes by guessing from text or layout. |
| Rule engine | Run the four pure checks and assign severities using versioned configuration. | Call an LLM to determine rule outcomes. |
| Investigator | Use bounded read-only tools to explain findings and select one allowed next action. | Edit invoice fields, finding severity, totals, risk, or recipient contacts. |
| Number guard | Compare numeric content with a server-owned fact table and apply retry/template fallback to every generated artifact. | Allow unsupported numbers into final UI copy or audio. |
| Client report generator | Group actionable open findings by normalized supplier identity; render an English or Arabic client summary and supplier notes using deterministic templates. | Contact suppliers, infer recipient details, include manual-review invoices, or include bookkeeper-only judgment items. |
| Persistence | Store clients and contact fields, batches, invoices, findings, traces, reports, and supplier notes. | Log full invoice content, credentials, or unnecessary contact data. |

## 3.2 External integrations

| Integration | Use | Failure behaviour |
|---|---|---|
| Vision LLM provider | Structured extraction; later, agent investigation and tool calling. | One extraction retry; after failure or invalid data, mark manual review. Agent failure uses a deterministic recommendation template. |
| Tesseract OCR | English + Arabic text recognition and word coordinates. | If text/coordinates are weak, omit the box. The finding remains visible. |
| Mock supplier data (JSON) | Supplier lookup for the hackathon agent. | Return “supplier data unavailable”; do not infer supplier status or supplier contact details. |
| Similar-invoice lookup | Read-only search over invoices in the batch or fixture data. | Return no match when confidence is below the configured threshold. |
| FTA rule source | Read-only source lookup for the investigation trace. | Show source unavailable; do not let an agent invent a legal citation. |
| ElevenLabs TTS (P1) | Speak the checked Saqr line. | Keep text visible and allow replay/retry; never synthesize unchecked text. |
| WhatsApp / mailto | Open the prepared **client summary** in WhatsApp addressed to the client's finance contact, or prepare an email to that client contact. | Copy remains available. Delivery is not automated; the user reviews and sends. Saqr never contacts suppliers. |

## 3.3 Client-report communication boundary

1. `Client.contact_whatsapp` and `Client.contact_email` identify the intended client-side recipient; they are not supplier contact fields.
2. The web app opens a `wa.me` click-to-chat URL addressed to the client contact and populated with the URL-encoded client report. The user reviews the text and presses Send in WhatsApp.
3. The report includes a forward-ready note for each supplier that needs to act. The client may forward an individual note; Saqr does not open a supplier chat.
4. If WhatsApp is unavailable or the client has no WhatsApp contact, the user can copy the report or use the email fallback when an email address exists.
5. No server-side message delivery, WhatsApp Business API, supplier address book, or automatic forwarding is part of this design.

# 4. Invoice processing workflow

## 4.1 Product flow

The product path remains capture → read → validate → check → investigate → explain → report. The updated end action is a **client report**, not a supplier message. Findings are grouped by supplier for readability, but the recipient remains the client's finance contact.

## 4.2 Processing sequence

1. **Capture:** the browser uses the live camera viewfinder when supported, or the native camera picker/PDF upload fallback. Resize raster images on-device, preserve orientation, and upload with batch and client identifiers.
2. **Create work records:** API stores invoice metadata and file reference, sets status to `UPLOADED`, and returns an invoice ID immediately.
3. **Extract:** vision model returns a structured invoice object. Validate the response against Pydantic; normalize Arabic digits and whitespace in code.
4. **Validate:** calculate line totals, taxable subtotal, VAT, and grand total using integer fils. If inconsistent, retry extraction once with validation feedback.
5. **Locate:** run OCR to get word-level coordinates. Match fields to OCR spans. Missing or ambiguous matches produce no overlay.
6. **Check:** execute the four deterministic rules. Persist findings, severity, evidence, configuration version, and computed facts.
7. **Investigate:** for each finding, run the bounded agent with read-only tools. Persist every tool call and result in order.
8. **Verify:** validate the agent's action and explanation, check all numbers against the fact table, retry once, then render safe template text.
9. **React:** calculate risk totals on the API, map invoice/batch state to a Saqr mood, and return a stable response for the UI.
10. **Report:** group open findings by normalized supplier identity and draft one client summary in English or Arabic, with a forward-ready note per supplier that needs to act. The user opens WhatsApp to the **client contact**, copies the text, or uses email. Saqr does not contact suppliers.

![Updated report hand-off](../assets/client-report-flow.png){ width=6.1in }

*Figure 2. Client-report hand-off. The client receives the summary and chooses whether to forward individual supplier notes.*

## 4.3 Invoice state machine

“Needs manual review” is a valid terminal result, not a system error.

| State | Entered when | Exit / UI behaviour |
|---|---|---|
| `UPLOADED` | File passed upload validation and invoice record exists. | Queue extraction; show received/uploaded state. |
| `EXTRACTING` | Vision extraction is in progress. | On valid response, move to `VALIDATING`; on provider/file failure, `FAILED`. |
| `VALIDATING` | Schema, normalization, and arithmetic checks run. | If unusable after one retry, `NEEDS_MANUAL_REVIEW`; otherwise `CHECKING_RULES`. |
| `CHECKING_RULES` | Four pure functions execute. | Persist clear/findings; findings proceed to `INVESTIGATING`; a clear invoice can become `READY`. |
| `INVESTIGATING` | Agent works on findings within tool limits. | `READY` after bounded output or safe fallback. |
| `READY` | A safe result is available to display. | Show risk, facts, overlays where located, Saqr reaction, and report-eligible findings. |
| `NEEDS_MANUAL_REVIEW` | Extraction or arithmetic cannot be trusted. | Explain why no automated conclusion was made; do not include the invoice in a client report. |
| `FAILED` | File processing failed for a technical reason. | Show retry option and useful error code/message; do not include the invoice in a client report. |

> **Progress update choice**\
> For the hackathon, return HTTP 202 after creating invoice records, process in FastAPI background tasks, and let the client poll batch/invoice status about once per second. This is the simplest route to incremental counter updates. It is not a durable production queue; restart recovery remains an open production concern.

# 5. Frontend design

## 5.1 Screens and responsibilities

The screen order below is the approved 2 December flow and supersedes the earlier shorter flow.

| Flow | Screen | Primary UI |
|---:|---|---|
| 1 | Welcome | Start scanning; Try demo batch; Saqr welcome pose. |
| 2 | Choose client | Client name; recent clients; create-client entry. |
| 3 | Scan | Live camera viewfinder, scan frame and line, VAT-at-risk counter, shutter, PDF upload. |
| 3b | Camera blocked | Explain how to re-enable camera access; offer upload instead. |
| 4 | Batch in progress | Progress bar, live counter, and per-invoice states: ready, checking, waiting, needs review, failed + retry. |
| 5 | Invoice detail | Highlights, Saqr line + voice, findings, “How Saqr checked”, and “not tax advice” note. |
| 5b | Needs review | Explain why no conclusion was made (for example, lines vs. total mismatch); offer retake or manual check. |
| 6 | Batch results | Risk-sorted list, filters, and total VAT at risk. |
| 7 | Report to client | Client contact; problem invoices grouped by supplier; language choice and report generation. |
| 8 | WhatsApp to client | Summary preview + forward-ready supplier notes; EN/AR; WhatsApp, Copy, and email actions. |

## 5.2 Suggested client structure

The application projects live directly under the repository root. Do not introduce an `apps/` directory. The following is the suggested Next.js structure under `web/src/`; exact component placement may evolve without changing the route contract.

```text
web/src/
  app/
    page.tsx                              # Welcome
    clients/
      new/page.tsx                        # Create client
    batches/
      [batchId]/
        page.tsx                          # Scan / batch progress / results entry
        report/page.tsx                   # Report to client
    invoices/
      [invoiceId]/page.tsx                # Invoice detail / needs review
  components/
    saqr/Saqr.tsx
    invoice/InvoiceViewer.tsx
    invoice/FieldOverlay.tsx
    batch/RiskCounter.tsx
    batch/ProcessingStatus.tsx
    report/ClientReport.tsx
    report/SupplierNote.tsx
  lib/
    api-client.ts
    types.ts
    format-money.ts
    locale.ts
```

The updated route is `batches/[batchId]/report/page.tsx`. Add `clients/new/page.tsx`. Replace the previous `messages/SupplierMessageCard.tsx` with `report/ClientReport.tsx` and `report/SupplierNote.tsx`. No `messages/` route or supplier-directed message component should remain in the current design.

## 5.3 Client state and refresh behaviour

- **Server state:** keep clients, batches, invoices, findings, traces, reports, and supplier notes in a query cache (TanStack Query is a reasonable choice, but not mandated by the PRD). Invalidate or refetch after upload, acceptance, report generation, or report-status changes.
- **Transient UI state:** camera permission, selected files, active invoice, language selector, open trace group, report preview state, and animation state remain local to the client.
- **Polling:** poll batch summary while any invoice is non-terminal; stop when all are `READY`, `NEEDS_MANUAL_REVIEW`, or `FAILED`. Avoid polling every invoice independently when batch status is enough.
- **Risk counter:** display the API-computed amount only. Animate the transition between values, but never calculate legal/risk totals in the browser.
- **Report state:** load the report for the selected language; display each `SupplierNote` as a separate forward-ready block. The complete WhatsApp preview is addressed to the client contact.
- **Accessibility:** every risk state has a text label as well as colour; camera and upload controls have labels; Saqr's spoken line is also readable; report actions have explicit recipient labels.

## 5.4 Saqr component contract

```tsx
<Saqr mood="alarmed" size={128} />
```

- `mood`: `calm | thinking | suspicious | alarmed | talking | blink | celebrate | wave`.
- `size`: rendered size in pixels.
- `line`: checked, localized text supplied by API/UI state; never free-form unverified model output.
- While the checked line is being spoken, set `mood="talking"` and synchronize the mouth-open/mouth-closed frames with the audio. When speech ends, return to the underlying risk/state mood.

| Mood | Trigger | Motion / presentation |
|---|---|---|
| Calm | Invoice passes all rules. | Slow breathing bob; nod when an invoice passes; green check. |
| Thinking | Extraction or agent is running. | Head tilt; three dots bounce; tool calls may appear in the trace. |
| Suspicious | Worst finding is medium risk. | Leans in; narrows eyes; amber field marker and amber “?” bubble. |
| Alarmed | Any high finding. | Feathers rise into a puffed red crest; quick shake; short swoop toward a confirmed boxed field; red “!” bubble. |
| Talking | Saqr's checked line is being spoken. | Mouth-open/mouth-closed frame synchronized with audio. |
| Blink | Idle animation, every few seconds when no higher-priority action is active. | Brief blink; must not interrupt a critical reaction or speech. |
| Celebrate | The completed batch is all clear. | Positive celebration pose; use only when all reportable checks are clear. |
| Wave | Welcome screen. | Friendly wave pose on entry/welcome. |

Use one approved base 3D clay-style falcon image and align all transparent PNG mood variants to the same body position. Mood changes cross-fade in approximately 200 ms. The drawn prototype falcon is a placeholder. The `talking` mood is a speech-state overlay in the presentation layer; the underlying invoice risk state remains available in the invoice/result data and is restored when speech ends.

## 5.5 Field overlay coordinate contract

- Store boxes in normalized page coordinates `(x, y, width, height)` from `0.0` to `1.0` so the browser can scale them to the displayed page size.
- Keep page index and field key with every box. For PDFs, use a consistent page-rendering strategy before OCR and ensure the same page dimensions drive the overlay.
- Normalize candidate field text before matching: Unicode normalization, digit conversion, whitespace collapse, and punctuation cleanup. Preserve the original displayed value.
- If multiple OCR spans match, the match is partial, or confidence falls below the configured threshold, return no box for that field. The finding still appears in text.

# 6. Backend design

## 6.1 Suggested backend modules

The backend project root is `api/`; application modules live under `api/app/`. There is no `apps/api/` path.

```text
api/app/
  main.py
  api/v1/
    clients.py
    batches.py
    invoices.py
    findings.py
    reports.py
  core/
    config.py
    errors.py
    logging.py
  schemas/
    client.py
    invoice.py
    batch.py
    finding.py
    report.py
    supplier_note.py
    agent.py
  models/
    client.py
    batch.py
    invoice.py
    finding.py
    agent_run.py
    client_report.py
    supplier_note.py
  services/
    processing.py
    extraction.py
    normalization.py
    arithmetic.py
    field_alignment.py
    risk.py
    reporting.py
  rules/
    engine.py
    required_details.py
    vat_arithmetic.py
    check_record.py
    duplicate.py
    config.yaml
  agent/
    investigator.py
    tools.py
    number_guard.py
    prompts/
  integrations/
    llm_provider.py
    ocr_tesseract.py
    tts_elevenlabs.py
  repositories/
  tests/
```

The module names above are a proposed structure. Keep domain contracts stable even if internal file placement changes. Do not add `messages.py`, `supplier_message.py`, or `messaging.py` as the current report abstraction; use `reports.py`, `client_report.py`, `supplier_note.py`, and `reporting.py` instead.

## 6.2 Extraction data contract

The vision model should return a strict JSON object rather than prose. Pydantic validates structure and types. Nullable/unknown fields remain null; do not ask the model to guess a missing TRN or date. Keep raw model output only in restricted debugging logs if needed, with sensitive values redacted.

```text
InvoiceExtraction
  document_label: str | null
  supplier: { name, address, trn }
  buyer: { name, address, trn }
  invoice_number: str | null
  invoice_date: date | null
  currency: "AED" | other | null
  line_items: [{ description, quantity, unit_price_fils,
                 taxable_amount_fils, vat_rate, vat_amount_fils }]
  subtotal_fils: int | null
  total_vat_fils: int | null
  grand_total_fils: int | null
  source_language: "en" | "ar" | "mixed" | "unknown"
  extraction_warnings: [str]
```

The exact schema may be simplified for the demo, but fields needed by every enabled rule must be present. Store money as integer fils. Convert Arabic-Indic and Eastern Arabic-Indic digits to canonical numeric representation in backend code before arithmetic.

## 6.3 Arithmetic validation

- Recompute each line's taxable amount and VAT using extracted quantity, unit price, and configured VAT rate/rounding rule. Confirm the applicable rounding behaviour and encode it once.
- Compare recomputed subtotal, VAT total, and grand total with extracted totals. Keep an explicit tolerance policy in configuration; do not silently alter extracted values.
- On mismatch, send validation feedback into one extraction retry. If still inconsistent, move to `NEEDS_MANUAL_REVIEW` and expose the exact mismatch as a review note.
- Represent amounts as integer fils throughout API, database, and risk aggregation. Format AED values only at the presentation edge.

## 6.4 Deterministic VAT rule engine

| Rule | Check | Output |
|---|---|---|
| R1 — Required details | Check required invoice details, including supplier/buyer identification fields such as TRN where applicable. Exact mandatory-field list comes from approved rule configuration. | Finding or pass; field key; evidence; severity. |
| R2 — VAT adds up | Compare recomputed taxable amounts, VAT, and totals with invoice values. | Arithmetic mismatch finding with computed vs extracted facts. |
| R3 — AED 10,000+ check | For purchases at or above AED 10,000, check whether the required record verification/check record exists. | Missing-record finding or pass, based on the confirmed source rule. |
| R4 — Possible duplicate | Compare supplier identity, invoice number/date, amount, and configured signals against known invoices. | Possible-duplicate finding with matched invoice references and confidence. |

> **Regulatory validation gate**\
> The PRD names the four checks and refers to FTA Decision No. 13 of 2026, but this technical source material does not specify every legal field, exception, effective-date rule, record format, or severity mapping. Before coding R1–R4 as legal checks, confirm the exact text and cite it in versioned configuration. Do not infer missing legal requirements from this document.

## 6.5 Rule configuration and result model

```yaml
ruleset_version: "demo-2026-12-01"
currency: "AED"
large_purchase_threshold_fils: 1000000 # AED 10,000 = 1,000,000 fils
checks:
  required_details: { enabled: true, source_ref: "PENDING_FTA_CONFIRMATION" }
  vat_arithmetic: { enabled: true, tolerance_fils: 0 }
  check_record: { enabled: true, source_ref: "PENDING_FTA_CONFIRMATION" }
  possible_duplicate: { enabled: true, match_threshold: 0.90 }
severity_map:
  missing_required_tax_identifier: high
  vat_total_mismatch: high
  missing_large_purchase_record: medium
  possible_duplicate: medium
```

The values above are implementation placeholders, not legal conclusions. Validate the threshold boundary, VAT arithmetic tolerance, duplicate score threshold, required details, and severity mapping before demo evaluation. A rule result stores `rule_id`, `outcome`, `severity`, `evidence`, `source_ref`, `ruleset_version`, and computed facts.

## 6.6 Risk aggregation

The top counter is the sum of input VAT on high- and medium-risk invoices. Proposed aggregation: include an invoice once (not once per finding) when it has at least one open high/medium finding. If P1 override is used, recalculate the invoice contribution based on its remaining open findings; only when no qualifying finding remains should its VAT stop contributing. Persist accepted findings and notes in the audit trail.

```python
batch_vat_at_risk_fils = sum(
    invoice.input_vat_fils
    for invoice in batch.invoices
    if invoice.status == "READY"
    and any(
        finding.status == "OPEN"
        and finding.severity in {"HIGH", "MEDIUM"}
        for finding in invoice.findings
    )
)
```

## 6.7 Investigator agent and tools

The investigator is a bounded reasoning layer that runs after rules have produced a finding. It helps answer “why?” and “what should the bookkeeper do next?” It does not decide whether a finding exists or edit underlying facts.

| Tool | Input | Output / safety |
|---|---|---|
| `supplier_lookup` | Normalized supplier name and/or TRN. | Mock supplier record or explicit not-found result; read-only. Never infer contact details. |
| `similar_invoices` | Supplier key, invoice number, date, and amount. | Candidate invoice references with match features; no forced duplicate conclusion. |
| `rule_source_lookup` | Rule ID or source reference. | Approved source excerpt/metadata only; unavailable must be explicit. |
| `vat_calculator` | Amounts and rates from the server fact table. | Deterministic result; agent must not do free-form arithmetic. |

- Maximum five tool calls per finding. Enforce this in the orchestrator, not only in the prompt.
- Tool schemas are typed and narrow. Tools are read-only; do not expose general SQL, filesystem access, arbitrary HTTP, or shell execution.
- Return one enum action, a concise explanation, and optional references to known fact IDs. Persist model/provider metadata and the ordered tool trace.
- If the agent times out or returns invalid output, use a deterministic action and template derived from the rule ID and finding evidence.

## 6.8 Number integrity guard

A server-built fact table is the source of truth for every numeric statement. It contains permitted amounts, counts, dates, thresholds, invoice identifiers, and VAT results for the current invoice/batch. The agent should preferably reference fact IDs; the backend renders their values into final localized text.

1. Build facts from validated extraction and deterministic rule output before the agent starts.
2. Validate the action against a fixed enum and scan generated explanation, Saqr line, client summary, and every supplier note for numeric tokens, including currency amounts, percentages, dates, and invoice numbers.
3. Canonicalize detected tokens and compare them with the allowed fact table. Any unsupported or altered number fails validation.
4. Retry generation once with allowed facts and the validation error. If it still fails, replace the text with a deterministic template; never show or speak rejected text.
5. Generate TTS only from final checked Saqr text. Store the checked text hash/version with the audio cache record.

> **Safer generation pattern**\
> Prefer structured agent output such as `{ action, explanation_template, fact_ids[] }` over unrestricted numeric prose. The server resolves fact IDs to values and produces final localized sentences. Regex validation remains a final defensive check.

## 6.9 Client report generation

- The bookkeeper does not contact suppliers directly. Saqr drafts one summary message per batch to the client's finance contact, grouping open findings by normalized supplier identity.
- For each supplier whose finding needs supplier action (reissue or a supporting document), attach a short forward-ready note the client can pass on. Duplicates are mentioned in the summary as excluded; “needs bookkeeper judgment” and manual-review invoices are left out.
- Use deterministic templates with placeholders from verified invoice/finding fields; the final text must pass the same number guard. Provide English and Arabic variants.
- The WhatsApp action opens a `wa.me` link to the client contact with the URL-encoded summary. The user reviews and sends; Saqr never sends automatically. Copy and `mailto` remain fallbacks.

**Implementation contract:** one `ClientReport` is generated for each `(batch_id, language)` pair. Each report may have zero or more `SupplierNote` children, one per normalized supplier that needs supplier action. In this proposed baseline, `ClientReport.body` is the WhatsApp-ready client message: it contains the client summary and the forward-ready supplier-note text. Each `SupplierNote` is also exposed as a separate block so the client can copy or forward it individually. Do not include a supplier phone number or open a supplier chat. If the final report becomes too long for a practical click-to-chat hand-off, use the explicit Copy/email fallback rather than silently dropping supplier instructions.

**Report inclusion policy**

| Finding/action category | Included in client summary | Supplier note |
|---|---|---|
| Request corrected/reissued invoice | Yes | Yes |
| Request supporting/check record | Yes | Yes |
| Possible duplicate | Yes, as excluded from the batch/VAT claim where applicable; do not assert fraud or supplier fault | No |
| Needs bookkeeper judgment | No; keep with the bookkeeper for review | No |
| `NEEDS_MANUAL_REVIEW` invoice | No conclusion; excluded from the client report | No |
| Clear invoice / no action | No | No |

# 7. Data model and persistence

Use SQLAlchemy models with UUID identifiers and UTC timestamps. SQLite is sufficient for the hackathon demo, but repositories should avoid SQLite-specific business logic so a managed relational database can replace it later.

| Entity | Important fields | Relationships / notes |
|---|---|---|
| `Client` | `id`, `display_name`, `contact_name`, `contact_whatsapp`, `contact_email`, `created_at` | One client has many batches. Contact fields identify the client's finance contact, not suppliers. Field requiredness/validation is listed as an open decision. |
| `Batch` | `id`, `client_id`, `status`, `currency`, `created_at`, `completed_at` | One batch belongs to one client and contains up to 20 invoices; one-click demo setup creates eight prepared invoices. |
| `Invoice` | `id`, `batch_id`, `file_key`, `original_filename`, `mime_type`, `page_count`, `status`, `risk_level`, `extracted_data_json`, `input_vat_fils`, `created_at` | One batch has many invoices. Store the file outside the relational row and keep a storage key. |
| `InvoiceFinding` | `id`, `invoice_id`, `rule_id`, `severity`, `status`, `field_key`, `evidence_json`, `source_ref`, `ruleset_version`, `risk_contribution_fils` | One invoice has zero or more findings. Status includes `OPEN` and `ACCEPTED` for P1 override. |
| `AgentRun` | `id`, `invoice_id`, `finding_id`, `status`, `action`, `explanation`, `provider`, `model`, `started_at`, `completed_at` | One agent run per finding attempt; retain retry/fallback outcome. |
| `AgentToolCall` | `id`, `agent_run_id`, `sequence`, `tool_name`, `arguments_json`, `result_json`, `status`, `duration_ms` | Ordered trace. Redact sensitive values from logs where possible. |
| `ClientReport` | `id`, `batch_id`, `language`, `body`, `status`, `created_at` | One per batch per language. `status` is `DRAFT`, `OPENED`, or `COPIED`. Suggested uniqueness constraint: `(batch_id, language)`. The report body is the complete client-facing message. |
| `SupplierNote` | `id`, `client_report_id`, `supplier_key`, `finding_ids`, `body` | One per supplier that needs supplier action for that report. `finding_ids` references the included actionable findings. |
| `FindingAuditEvent` | `id`, `finding_id`, `event_type`, `note`, `created_at` | Append-only record for accept/override actions and notes. |

## 7.1 Data representation rules

- **Money:** integer fils (1 AED = 100 fils). Never use floating-point storage for monetary values.
- **Dates:** store invoice date as a date value when known; store created/updated timestamps in UTC. Return ISO 8601 strings from the API.
- **Extraction payload:** store a versioned JSON snapshot plus normalized columns needed for filtering, sorting, and evaluation.
- **Bounding boxes:** store page index, normalized x/y/width/height, field key, and match confidence. No box is better than a wrong box.
- **Source provenance:** every legal rule finding stores ruleset version and source reference; final configured source references must be reviewed by the product owner.
- **File storage:** database stores `file_key`, not raw file bytes. For the demo use a persistent upload volume and an abstraction that can be replaced with object storage.
- **Client contact data:** keep client contact fields on the `Client` record. Do not copy supplier contact details into reports or tool traces. Avoid logging full WhatsApp numbers or email addresses.
- **Report language:** persist `language` on `ClientReport`; generate English and Arabic independently from verified facts using deterministic localized templates.
- **Supplier grouping:** use a normalized, deterministic `supplier_key`; do not use model-invented supplier identities as report grouping keys.
- **Report status:** `DRAFT` is initial; `OPENED` and `COPIED` record user actions. The exact write/transition endpoint is an open API detail until confirmed.

## 7.2 Suggested relationship map

```text
Client 1 ---- * Batch 1 ---- * Invoice 1 ---- * InvoiceFinding
  |                              |                  |
  |                              +---- * AgentRun --+---- * AgentToolCall
  |                                                 +---- * FindingAuditEvent
  |
  +---- contact_name / contact_whatsapp / contact_email

Batch 1 ---- * ClientReport 1 ---- * SupplierNote
                  |
                  +---- language: en | ar
                  +---- status: DRAFT | OPENED | COPIED
```

One batch may have an English and an Arabic `ClientReport`. Each report contains the note records for the suppliers that need action in that language. Do not create a `SupplierMessage` entity in the revised model.

# 8. API contract

Use a versioned JSON REST API under `/api/v1`. Upload endpoints use `multipart/form-data`; other requests and responses use JSON. All responses should have stable schemas and a consistent error envelope.

## 8.1 Proposed endpoints

| Method + path | Purpose | Priority |
|---|---|---|
| `POST /clients` | Create a client and its finance contact fields. | P0 |
| `GET /clients` | List recent clients for the Choose client screen. | P0 — proposed to support the approved screen |
| `POST /batches` | Create a batch for one client. | P0 |
| `POST /batches/{batch_id}/demo` | Create and process the eight-invoice demo batch. | P0 |
| `POST /batches/{batch_id}/invoices` | Upload one or more photos/PDFs; return created invoice IDs and 202 status. | P0 |
| `GET /batches/{batch_id}` | Batch progress, invoice summaries, and computed VAT-at-risk total. | P0 |
| `GET /invoices/{invoice_id}` | Invoice extraction, findings, fields, boxes, safe Saqr line, and facts. | P0 |
| `GET /invoices/{invoice_id}/trace` | Ordered agent tool trace. | P1 |
| `POST /findings/{finding_id}/accept` | Accept a finding with a note and recompute risk. | P1 |
| `GET /batches/{batch_id}/report?language=en` | Retrieve the report for a batch and selected language, including supplier notes. | P0 |
| `POST /batches/{batch_id}/report/generate` | Generate or regenerate the English or Arabic client report from verified findings. | P0 |
| `GET /batches/{batch_id}/export.csv` | Download batch results as CSV. | P2 |

The previous endpoints are replaced as follows:

| Old | New |
|---|---|
| `GET /batches/{id}/messages` | `GET /batches/{id}/report` |
| `POST /batches/{id}/messages/generate` | `POST /batches/{id}/report/generate` |

`language` is selected by query/body (for example `en` or `ar`). The final request/response schema and report-status update operation must be pinned before implementation; do not reintroduce supplier-directed message endpoints.

## 8.2 Upload response example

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

## 8.3 Batch response shape

```json
{
  "id": "<uuid>",
  "status": "PROCESSING",
  "progress": { "total": 8, "ready": 3, "manual_review": 0, "failed": 0 },
  "vat_at_risk_fils": 1245000,
  "currency": "AED",
  "invoices": [
    { "id": "<uuid>", "invoice_number": "INV-003", "status": "READY",
      "risk_level": "HIGH", "input_vat_fils": 125000 }
  ]
}
```

## 8.4 Invoice detail response shape

```json
{
  "id": "<uuid>",
  "status": "READY",
  "extraction": { "supplier": {}, "buyer": {}, "totals": {} },
  "findings": [
    {
      "id": "<uuid>", "rule_id": "R1_REQUIRED_DETAILS",
      "severity": "HIGH", "status": "OPEN",
      "field_key": "supplier.trn",
      "message": "Supplier TRN requires review.",
      "boxes": [{ "page": 0, "x": 0.42, "y": 0.18,
        "width": 0.20, "height": 0.025 }]
    }
  ],
  "saqr": { "mood": "alarmed", "line": "...", "line_verified": true }
}
```

## 8.5 Client report response shape

```json
{
  "id": "<uuid>",
  "batch_id": "<uuid>",
  "language": "en",
  "body": "Client-facing summary including the forward-ready supplier notes...",
  "status": "DRAFT",
  "created_at": "2026-12-02T12:00:00Z",
  "supplier_notes": [
    {
      "id": "<uuid>",
      "supplier_key": "normalized-supplier-key",
      "finding_ids": ["<uuid>"],
      "body": "Please reissue the invoice with the corrected tax details..."
    }
  ],
  "recipient": {
    "contact_name": "Client finance contact",
    "contact_whatsapp": "+9715XXXXXXXX",
    "contact_email": "finance@example.test"
  },
  "actions": {
    "whatsapp_url": "https://wa.me/<client-number>?text=<url-encoded-report>",
    "copy_available": true,
    "email_available": true
  }
}
```

The example is illustrative, not a production identifier or contact. Do not expose report recipient details unless the UI needs them. The `whatsapp_url` must use the client's contact number, never a supplier number.

## 8.6 Error envelope

```json
{
  "error": {
    "code": "UPLOAD_TYPE_NOT_ALLOWED",
    "message": "Upload a supported image or PDF file.",
    "request_id": "<uuid>"
  }
}
```

Do not expose stack traces, provider responses, or raw prompt content in API errors. Include a request ID so the team can correlate a user-visible failure with sanitized server logs.

# 9. Reliability, security, and performance

## 9.1 Upload and file safety

- Allow only explicitly supported image and PDF MIME types; validate content signatures rather than trusting the filename.
- Enforce the 20-invoice batch cap and a configurable per-file size/page limit. The PRD does not state the exact file-size cap, so choose and document one before the demo.
- Generate server-side storage names; never use untrusted file paths. Keep uploads outside the public web root.
- Resize phone images on-device while preserving readable text and orientation. Avoid destructive compression that harms OCR quality.
- Set request timeouts, provider timeouts, and bounded retries. Do not retry indefinitely or duplicate processing work on repeated client requests.

## 9.2 Data protection

- Invoices contain business identifiers and financial information. Use HTTPS, server-side secrets, restricted storage access, and sanitized logs.
- Do not put API keys in Next.js public environment variables. Keep LLM, OCR cloud fallback, and TTS credentials on the backend.
- Avoid logging full invoice images, full OCR text, TRNs, addresses, complete reports, full WhatsApp numbers, email addresses, or supplier notes unless required for a controlled debugging session.
- Define retention and deletion behaviour before real customer use. The PRD does not define retention, data residency, or user authentication.
- For the public demo, do not present the client ID as a security boundary. Access control and tenant isolation need an explicit design before real multi-business deployment.
- Client contact fields are recipient data for the client report only. Do not use them as supplier contacts or expose them to the investigator tools.

## 9.3 Performance and resilience

| Area | MVP control | Fallback |
|---|---|---|
| Photo-to-reaction | Target <= 10 seconds for one representative invoice; measure each stage independently. | Show processing state; no fabricated partial result. |
| LLM extraction | One retry; set max output and request timeout. | Needs manual review. |
| OCR alignment | Bound page resolution and OCR time. | Show finding without a field box. |
| Agent | At most five tools per finding; short timeout; structured response. | Template recommendation and visible trace status. |
| Report generation | Deterministic templates, fixed language set, grouping by normalized supplier key, and bounded input length. | Use a deterministic safe fallback or show report unavailable; do not invent supplier/action text. |
| WhatsApp/email hand-off | Build a URL-encoded message addressed to the client contact. | Copy remains available; email only when client email exists. |
| TTS | P1; cache by checked text + voice + locale. | Text-only Saqr line. |
| Background processing | FastAPI background tasks for demo. | On restart, stale `PROCESSING` records need a recovery/retry policy before production. |

## 9.4 Risk and trust UX

- Use red/amber/green with explicit HIGH/MEDIUM/CLEAR text labels; never rely on colour alone.
- Show evidence and the exact field/rule behind every flag, along with source reference when confirmed.
- Label findings as review flags, not tax advice. Present manual review as a legitimate outcome.
- Ensure the at-risk counter is computed from invoice facts on the API. Do not double-count invoices with multiple findings.
- The client report must explain which suppliers need action without implying that Saqr contacted them.
- Possible duplicates are described as excluded/reviewed items, not as confirmed wrongdoing unless authoritative evidence supports that conclusion.

# 10. Testing and evaluation

## 10.1 Test data generator

Build a Python generator that creates English and bilingual invoices with known ground truth. Inject controlled defects into each rule and print a camera-demo subset. Each generated invoice should have a stable fixture ID, expected extracted fields, expected rule outcomes, expected severity, and expected recommended action.

| Test layer | Cases | Pass condition |
|---|---|---|
| Unit — normalization | Arabic-Indic digits, Eastern Arabic-Indic digits, whitespace, punctuation, null, malformed values. | Normalization is deterministic and preserves original display text. |
| Unit — arithmetic | Correct totals, VAT mismatch, line rounding, missing totals, invalid numeric values. | Integer-fils calculations match approved examples; inconsistent data routes to manual review after retry. |
| Unit — rules | Positive/negative cases for R1–R4; boundary at AED 10,000; duplicate near-matches. | Expected outcome, severity, and evidence match fixture labels. |
| Unit — number guard | Allowed, altered, unsupported numbers; Arabic digits; dates; invoice numbers; report and note text. | Unsupported numeric claim is rejected; template fallback is safe. |
| Unit — report grouping | Same normalized supplier across invoices; different suppliers; alias/whitespace normalization. | One supplier note per normalized supplier and report language; no cross-supplier merging. |
| Unit — report exclusions | Possible duplicate, needs bookkeeper judgment, manual review, clear invoice. | Duplicate is mentioned as excluded; bookkeeper-judgment/manual-review/clear items create no supplier note and manual review is left out. |
| Unit — localization | English and Arabic templates with numeric facts. | Both variants preserve facts and pass the number guard. |
| Integration — pipeline | Upload → extract → validate → rules → agent → verify → persist → response → report. | Invoice reaches correct terminal state; report contains only eligible findings and child notes. |
| Integration — WhatsApp | Client contact set; supplier contact not present; generated `wa.me` URL. | URL targets client contact and contains URL-encoded report; no send occurs automatically. |
| Integration — fallbacks | WhatsApp unavailable/no contact; Copy; mailto with client email. | Copy remains available; email uses client contact only; missing email does not break report. |
| Integration — resilience | LLM timeout, invalid JSON, OCR empty, agent invalid action, tool error, TTS failure. | No fabricated result; fallback state is clear and logged. |
| Frontend — mobile | Camera allowed/denied, live viewfinder fallback, image/PDF upload, progress, overlays, reports, Arabic/English. | Works on a real phone viewport; no broken layout or inaccessible controls. |
| Evaluation — 30 invoices | Representative labelled set with injected failures and clean invoices. | Report per-rule accuracy and agent action accuracy; target PRD demo metrics. |

## 10.2 Evaluation report output

```text
Evaluation run: <timestamp> / ruleset: <version>
Invoices evaluated: 30
R1 required details: accuracy <...> / 30
R2 VAT arithmetic: accuracy <...> / 30
R3 check record: accuracy <...> / 30
R4 duplicate: accuracy <...> / 30
Agent action: accuracy <...> / findings
Client report grouping: <pass/fail>
Supplier-note eligibility: <pass/fail>
EN/AR report validation: <pass/fail>
Unsupported numbers: 0 (required)
Latency p50 / p95: <...> / <...> seconds
Failures by stage: extraction <...>, OCR <...>, agent <...>, report <...>
```

Do not report only a single overall accuracy score: the PRD target is at least 95% per rule. Keep generator seed and ruleset version with each report so runs are reproducible.

## 10.3 CI checks

- **Backend:** ruff, mypy, pytest.
- **Frontend:** TypeScript compiler (`tsc`), ESLint, and production build.
- **Integration/evaluation:** fast deterministic tests on every pull request; full 30-invoice evaluation at least before feature freeze/demo.
- **Report tests:** deterministic grouping, exclusion policy, one report per batch/language, report-number guard, correct recipient, URL encoding, and Copy/email fallbacks.
- **Secrets and environment:** CI must use test credentials or mocks; never expose production keys in logs.

# 11. Deployment and configuration

## 11.1 Deployment topology

| Service | Target | Deployment notes |
|---|---|---|
| Web frontend | Vercel | Public HTTPS app. Configure backend base URL and expose only public configuration. |
| API | Render, Railway, or Fly | Persistent FastAPI service; configure CORS for deployed web origin. |
| Database | SQLite for demo | Place database on persistent disk/volume. Do not rely on an ephemeral container filesystem. |
| Invoice files | Persistent upload directory for demo | Store outside source tree; replace with private object storage for production. |
| LLM/OCR/TTS | External provider APIs / local Tesseract | Call from backend only; use timeouts and usage limits. |

## 11.2 Environment configuration

```dotenv
APP_ENV=production
API_BASE_URL=https://<api-host>
WEB_ORIGIN=https://<web-host>
DATABASE_URL=sqlite:////data/saqr.db
UPLOAD_DIR=/data/uploads
MAX_BATCH_INVOICES=20
MAX_UPLOAD_BYTES=<team-defined-limit>
LLM_PROVIDER=<openai-or-anthropic>
LLM_API_KEY=<secret>
LLM_MODEL=<vision-and-tool-capable-model>
OCR_ENGINE=tesseract
TESSERACT_LANGS=eng+ara
TTS_ENABLED=false # enable for P1
ELEVENLABS_API_KEY=<secret>
RULESET_PATH=app/rules/config.yaml
LOG_LEVEL=INFO
```

Use a secret manager or platform environment settings for credentials. The values shown are variable names and placeholders, not valid credentials. Keep the same Pydantic settings model across local development and deployment.

## 11.3 Deployment smoke test

1. Open the public HTTPS URL on a real phone and confirm camera permission/capture works; verify the upload fallback when camera access is blocked.
2. Load the demo batch and confirm eight invoices appear with progressive statuses.
3. Confirm each completed invoice shows its findings, evidence, Saqr mood, and checked line.
4. Confirm the VAT-at-risk counter changes only when the API reports a completed invoice.
5. Open the tool trace and verify calls/results appear in order (when P1 is enabled).
6. Generate the English and Arabic client reports; confirm each supplier note is included; test the WhatsApp link addressed to the **client contact** and Copy, without sending automatically. Verify that no supplier chat is opened.
7. Restart the API service and confirm the database and uploaded files remain available.
8. Run the evaluation and capture the report for the Devpost/video demo.

# 12. Build plan, ownership, and delivery gates

The supplied PRD assigns Roxy to backend/AI work and the teammate to generator, frontend, and deployment. The split below preserves that ownership while making integration gates explicit. Final allocation remains subject to team confirmation.

| Date | Backend / AI (Roxy) | Frontend / generator / deploy (teammate) | Exit gate |
|---|---|---|---|
| Dec 1 | Repo, CI, data models, LLM client, Saqr base image. | Technical doc; confirm four rules against FTA text; English invoice generator. | Technical design agreed; CI runs. |
| Dec 2 | Extraction, validation, OCR word positions. | Bilingual layouts, API skeleton, first deploy. | Printed invoice photo extracted by live API. |
| Dec 3 | Four VAT rules with tests. | Camera scan screen, boxes, results list. | Demo batch runs end to end. |
| Dec 4 | Investigator agent, number guard. | Saqr moods, risk counter, invoice detail, and trace. | Each finding has checked recommendation and reaction. |
| Dec 5 | Evaluation, fix worst misses, voice. | **Report to client screen**, client report preview, WhatsApp-to-client link, supplier-note blocks, README. | Feature freeze; core flow stable. |
| Dec 6 | Buffer or Forger vs Saqr if P0/P1 are stable. | Polish and load test on a phone. | All checks green on live URL. |
| Dec 7 | Record 3-minute video. | Devpost page. | Submit by noon as planned in PRD. |

## 12.1 Critical path

The critical path is: invoice fixture + schema → extraction + arithmetic validation → deterministic rules → safe result DTO → scan UI → agent + number guard → **client report + supplier notes** → live-phone validation. Do not spend P0 time on Forger vs Saqr, export polish, or voice until a real printed invoice passes through the core pipeline and the client-facing report is correct.

## 12.2 Definition of done for P0

- A user can create a client or choose a recent client, create a batch, or load the eight-invoice demo batch from a public mobile URL.
- The batch accepts no more than 20 invoices and supports camera capture and PDF uploads, with a usable upload fallback when the live camera is blocked.
- Extraction is typed, arithmetic is independently checked, and one retry ends in a clear manual-review state when needed.
- All four configured rules have unit tests and versioned source references confirmed by the team.
- Every finding has evidence, severity, a bounded agent outcome or safe fallback, and a recorded tool trace.
- No unverified number appears in Saqr copy, client report, or supplier notes; the number guard has mismatch and fallback tests.
- VAT at risk is API-computed, invoice-deduplicated, and updates incrementally.
- The **client report** can be generated in English and Arabic, grouped by supplier with forward-ready notes, then opened in WhatsApp to the client's finance contact or copied; each note is independently available for the client to forward.
- The demo can be completed on a physical phone and meets the PRD evaluation/latency targets or records known gaps honestly.

# 13. Open decisions and risks

| Open item | Why it matters | Decision / owner needed |
|---|---|---|
| Exact legal meaning of R1–R4 | A technical label is not enough to implement a legally accurate VAT check. AED 10,000 threshold, evidence record, required details, duplicate signals, exceptions, and effective dates need authoritative confirmation. | Product/legal owner confirms FTA text and exact cases; engineering encodes approved versioned config. |
| LLM provider/model | Must support vision, structured output, and tool calling with acceptable latency/cost. | Select one provider; benchmark representative English/Arabic invoice photos. |
| Arabic OCR quality | Tesseract word positions may not reliably align on mixed-direction invoices or low-quality camera photos. | Run OCR against generated bilingual set; decide whether cloud OCR fallback is needed. |
| Image/PDF limits | The brief specifies 20 invoices per batch but not bytes, pages, or accepted formats beyond photo/PDF. | Set upload byte/page limits and allowed MIME types. |
| Authentication and tenant isolation | The product serves multiple businesses, but the PRD does not define login, roles, or ownership checks. | Keep demo scope explicit; define auth/tenant design before real customer deployment. |
| Retention and data residency | Invoices contain business and tax data. | Agree storage region, retention period, deletion, and provider data handling before production. |
| Background job durability | FastAPI background tasks can be lost on process restart. | Accept for demo or add a durable queue if deployment/reliability requires it. |
| Duplicate matching policy | False positives create avoidable follow-up and lower trust. | Define candidate fields, score threshold, fixture coverage, and “possible duplicate” wording. |
| At-risk override semantics | Multiple findings can exist on one invoice. | Keep VAT at risk while any open high/medium finding remains; confirm with product owner. |
| Client contact completeness | The UI/report needs a destination, but the product notes do not define whether name, WhatsApp, and email are mandatory or whether both channels must exist. | Define field validation, preferred channel, missing-contact behaviour, and whether the client can be edited after batch creation. |
| Report status transitions | `ClientReport` defines `DRAFT`, `OPENED`, and `COPIED`, but the product note does not define the status-write endpoint or whether the status is a last-action field or event history. | Confirm transition semantics and API contract before implementing status telemetry. |
| Live viewfinder vs. native camera picker | The UI prototype shows a live viewfinder with scan line (`getUserMedia`), which makes a stronger demo. | **Proposal:** use the live viewfinder for the demo; fall back to the native camera picker (`<input capture>`) if mobile browser support is a problem. |
| WhatsApp payload size | The client summary includes supplier-grouped findings and forward-ready supplier notes; large batches may create a long `wa.me` URL. | Set and test a safe payload-size limit. Keep Copy and email available; never truncate findings or supplier instructions silently. |

## 13.1 Known technical risks

- Arabic/English mixed-layout extraction may degrade under skew, blur, glare, and low resolution. Keep generated evaluation images and printed camera tests separate.
- OCR coordinates can be misaligned after client-side resize or PDF conversion. Normalize geometry against the exact image/page shown in the UI.
- LLM responses may be slow or malformed. Enforce strict schema parsing, timeouts, retry ceilings, and safe templates.
- SQLite is adequate for a single demo instance but not a substitute for production concurrency, access control, or backup design.
- A beautiful Saqr animation must never conceal uncertainty: mood is a visualization of deterministic status, not an independent tax judgment.
- WhatsApp click-to-chat URLs can be long for large reports. Keep the summary concise, impose a maximum generated message size, and preserve Copy/email fallbacks. Do not truncate facts silently; return a clear report-size validation error or a controlled shorter template.
- Client contact data is sensitive business contact information. Keep it separate from supplier identity and do not disclose it to agent tools.

# Appendix A. Fixed action set proposal

The PRD requires one action from a fixed list but does not name the list. The following is a proposed compact enum for implementation; product owners should approve wording before it is exposed in the UI.

| Action enum | When to use | Bookkeeper/client-facing intent |
|---|---|---|
| `REQUEST_CORRECTED_INVOICE` | Invoice contains a confirmed detail or arithmetic problem that the supplier can correct. | Include in the client report and create a forward-ready supplier note asking the client to request a corrected invoice. |
| `REQUEST_MISSING_RECORD` | Large-purchase check/verification record is missing, subject to approved rule interpretation. | Include in the client report and create a forward-ready supplier note requesting the supporting record. |
| `VERIFY_SUPPLIER_DETAILS` | Supplier identity/TRN or available supplier information needs confirmation. | Keep for bookkeeper judgment unless the rule/action is explicitly approved as supplier-actionable; do not create a supplier note by default. |
| `REVIEW_POSSIBLE_DUPLICATE` | Similar invoice candidate exists but it is not safe to conclude duplication. | Mention as excluded/held out in the client summary where appropriate; no supplier note. |
| `MANUAL_REVIEW` | Evidence is incomplete, conflicting, or not safely actionable. | Exclude from the client report; bookkeeper reviews manually. |
| `NO_ACTION` | No finding remains after deterministic checks. | No client report item and no supplier note. |

# Appendix B. Implementation notes

- Keep rule outcomes and agent recommendations as separate objects in the API and database.
- Keep provider prompts and model settings versioned; record model name, prompt version, ruleset version, and run timestamps for evaluation reproducibility.
- Use mock supplier data and deterministic tool fixtures for tests. Live external provider calls must be isolated behind adapters so the test suite can run offline.
- The repository layout has application roots at `api/` and `web/`; backend modules are under `api/app/`, frontend routes/components under `web/src/`. Do not use the superseded `apps/api/` or `apps/web/` paths.
- The concept brief's demo script, Saqr character description, and UI style are product requirements; use the sand background (`#F7EEDF`), soft teal (`#BFE3DC`), dark teal (`#123B3A`), Plus Jakarta Sans, and generous whitespace as the visual baseline.
- The sample AED 12,450 counter in the concept/diagram is illustrative demo copy. In the application, show only the amount calculated from the current batch records.
- The client report is deterministic output assembled from verified facts. The agent does not write or send the final client report directly.
- The client receives the report. Only the client may choose to forward a supplier note. No automated supplier communication is allowed.

---

**End of Saqr Technical Design Document v0.2.**
