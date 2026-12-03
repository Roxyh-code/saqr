# 00 — Product context and scope

> **Product basis:** The supplied product brief and the approved product decisions reflected throughout this documentation set. The client-report recipient, screen sequence, Saqr mood contract, and camera behaviour are defined here and in the related frontend, processing, and reporting documents.

## Product summary

**Saqr — The Falcon Who Audits Your Invoices** is a mobile-first web app for bookkeepers serving small UAE businesses. A bookkeeper selects a client, photographs or uploads purchase invoices, and receives a structured review result. The system extracts invoice fields, validates arithmetic, runs four deterministic VAT checks, investigates findings with a bounded AI agent, verifies generated numeric claims, and presents a Saqr falcon reaction.

**The final action is a WhatsApp summary to the client's finance contact, listing which supplier needs to fix what, with a forward-ready note for each supplier.** The client—not the bookkeeper through Saqr—passes the relevant note to each supplier. Saqr never contacts suppliers directly and never sends a message automatically.

The experience is a review assistant, not a tax filing system and not tax advice.

## Users and communication roles

- **Primary user — bookkeeper:** a bookkeeper at a small firm or freelancer serving several UAE businesses. They select the client whose books they are reviewing, scan purchase invoices, review findings, and prepare a report for the client's finance contact.
- **Report recipient — client's finance contact:** the named contact for the business whose books are being reviewed. The client contact receives the consolidated batch summary and can forward the relevant supplier note to the relevant supplier.
- **Supplier:** a third party mentioned in invoice findings. A supplier is **not** a Saqr message recipient or app user in this workflow. Supplier notes are prepared for the client to forward; Saqr does not open WhatsApp or email addressed to suppliers.

A *client* is the business whose books the bookkeeper keeps. A *supplier* is the issuer of a purchase invoice belonging to that client. Do not reverse these roles.

## Product goals

1. Catch invoices that may put an input VAT refund at risk before the VAT return is filed.
2. Show real, inspectable agent work: tool calls, verified numbers, and a visible trace.
3. Make the flow memorable through the Saqr falcon and phone-based invoice scanning.
4. Demonstrate engineering quality: tests, CI, typed contracts, and explicit error handling.
5. Give the bookkeeper one clear report to share with the client's finance contact, with supplier-specific notes the client can forward.

## User-facing screen flow

The following is the approved order from the approved UI/product decisions. `3b` and `5b` are alternate states, not additional mandatory steps in the happy path.

| Step | Screen | Primary UI / behaviour |
|---|---|---|
| 1 | **Welcome** | Saqr waves; **Start scanning** and **Try demo batch** |
| 2 | **Choose client** | Client name and recent clients; create a client when needed |
| 3 | **Scan** | Live camera viewfinder, scan frame and line, VAT-at-risk counter, shutter, and PDF upload |
| 3b | **Camera blocked** | Explain how to re-enable camera permission; keep upload available as the fallback |
| 4 | **Batch in progress** | Progress bar, live counter, and per-invoice states: ready, checking, waiting, needs review, failed, with retry where safe |
| 5 | **Invoice detail** | Field highlights, Saqr line and voice when enabled, findings, “How Saqr checked”, and “not tax advice” note |
| 5b | **Needs review** | Explain why no conclusion was made (for example, line/total mismatch); offer retake or manual check |
| 6 | **Batch results** | Risk-sorted list, filters, and total VAT at risk |
| 7 | **Report to client** | Client finance contact; problem invoices grouped by supplier |
| 8 | **WhatsApp to client** | Client summary preview plus forward-ready supplier notes; EN/AR; WhatsApp, Copy, and email actions |

## Processing capabilities and scope

### P0 — must ship

| ID | Feature | Acceptance summary |
|---|---|---|
| F1 | Batch setup | Create a batch for one client; demo batch contains eight prepared invoices |
| F2 | Capture | Camera photo or PDF; up to 20 invoices per batch; resize raster images on device before upload |
| F3 | Extraction | Typed source fields; normalize Arabic digits; distinguish extraction reliability from business arithmetic validity; at most one targeted retry within budget; see [04](04-backend-and-vat-rules.md#normalization-and-arithmetic-validation) |
| F4 | Field highlights | Boxes only for fields located by OCR word positions and matched to extracted values; never guess a box |
| F5 | Four VAT rules and risk | Required details, VAT arithmetic, AED 10,000+ check record, possible duplicate; pure functions and config-driven settings |
| F6 | Investigator agent | Up to five tool calls per finding; one action from a fixed set; short explanation; log every call |
| F7 | Number check | Validate action and role-bound evidence, render checked text, validate numbers; corrective retry within budget or safe fallback; see [05](05-agent-and-trust-guardrails.md#evidence-grounding-and-semantic-validation) |
| F8 | VAT-at-risk counter | Sum input VAT for high- and medium-risk invoices; update as each invoice finishes |
| F9 | Saqr reactions | Mood follows invoice/batch state; one short line per invoice, based on checked explanation |
| F10 | Client report | One summary per batch and language, addressed to the client's finance contact, grouped by supplier; include a forward-ready note only for each supplier that needs action; EN/AR; WhatsApp to client, Copy, and email fallbacks |
| F11 | Test invoices and evaluation | English and bilingual invoices with injected issues and known answers; report accuracy per rule and action |

### F10 — report inclusion policy

| Finding/action | In client summary? | Forward-ready `SupplierNote`? |
|---|---|---|
| Ask supplier to reissue (for example, missing/wrong TRN or VAT) | Yes | Yes |
| Request a supporting document (for example, delivery proof for a large purchase) | Yes | Yes |
| Possible duplicate | Yes, state that the duplicate was excluded | No |
| Needs bookkeeper judgment | No; bookkeeper handles it first | No |
| Invoice in `NEEDS_MANUAL_REVIEW` | No | No |
| Clear invoice / no open finding | No | No |

The report is not a list of all invoices. It is a client-facing summary of actionable open findings and explicitly excluded duplicates. Do not leak manual-review uncertainty or bookkeeper-only decisions into supplier-facing text.

### P1 — after the core loop is stable

| ID | Feature | Acceptance summary |
|---|---|---|
| F12 | Saqr voice | English/Arabic TTS; audio generated from the exact checked UI line and cached per invoice |
| F13 | Agent trace view | Show tool calls and results in order while the agent runs; polling or streaming |
| F14 | Live scan line | Animated scan frame and progress text such as “Invoice 3 of 8 — Saqr is reading…” |
| F15 | Override | Bookkeeper accepts a finding with a note; recalculate its risk contribution and keep an audit record |

### P2 — only if capacity remains

| ID | Feature | Acceptance summary |
|---|---|---|
| F16 | Forger vs Saqr | Fox agent creates adversarial invoices; show caught/missed score and explain misses |
| F17 | Export | Download batch results as CSV |

## Explicit P0 non-goals

Do not assume the current PRD requires authentication, full multi-tenant administration, a tax filing workflow, automatic WhatsApp/email delivery, direct supplier contact by Saqr, or a production-grade durable job queue. Add these only after an explicit scope decision. The client finance contact is the recipient of the report; the supplier receives a note only if the client chooses to forward it.

## Demo acceptance targets

| Measure | Target | Evaluation approach |
|---|---:|---|
| Rule accuracy | ≥95% per rule | Labelled 30-invoice set; report each rule independently |
| Correct agent action | ≥85% | Compare selected action with expected action for evaluated findings |
| Unsupported numeric claims | 0 | Check numeric tokens in agent explanations, Saqr lines, client report and supplier notes against computed facts |
| Photo-to-reaction time | ≤10 seconds | Upload acceptance to first usable Saqr reaction for one invoice |
| Live demo | End-to-end on phone | Public HTTPS URL; camera/fallback upload, results, client report and WhatsApp-to-client handoff |

Do not report only one overall accuracy score. Include per-rule results and the ruleset/fixture version.

## Experience and visual identity

- Product character: Saqr (صقر), an original falcon auditor.
- Visual style: playful character layer (Saqr on a soft-teal blob, verdict stickers) over a calm work layer (flat white cards on sand, deep-teal ink, gold highlights, Plus Jakarta Sans). Defined in [25](25-visual-language.md).
- Risk colours: red for HIGH, amber for MEDIUM, green for CLEAR. Always show a text label; colour alone is insufficient.
- WhatsApp actions use recognisable WhatsApp green.
- Copy: short, plain sentences (under 20 words) that state the next action.
- UI disclaimer: findings are flags for review, not tax advice.

## Trust promise

The product must never trade correctness for a polished demo. Deterministic checks own rule outcomes; AI is advisory; numbers come from validated server facts; uncertain extraction becomes manual review; and missing OCR geometry means no box. Client reports and supplier notes use verified fields and pass the same number guard. See [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md).
