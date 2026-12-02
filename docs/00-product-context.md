# 00 — Product context and scope

> Source: Saqr Technical Design Document v0.1, §§1–2, pp.2–4; source PRD and concept brief referenced by the technical design.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Product summary

**Saqr — The Falcon Who Audits Your Invoices** is a mobile-first web app for bookkeepers serving small UAE businesses. A bookkeeper creates a client batch, photographs or uploads purchase invoices, and receives a structured review result. The system extracts invoice fields, validates arithmetic, runs four deterministic VAT checks, investigates findings with a bounded AI agent, verifies generated numeric claims, and presents a Saqr falcon reaction. The final workflow drafts a correction request for the supplier in English or Arabic.

The experience is a review assistant, not a tax filing system and not tax advice.

## Users

- **Primary:** bookkeeper at a small firm or freelancer serving several small UAE businesses. They review stacks of purchase invoices before VAT returns and need to identify issues and request corrections.
- **Secondary:** supplier. The supplier only sees the correction request that the bookkeeper chooses to open/send through their own messaging app.

## Product goals

1. Catch invoices that may put an input VAT refund at risk before the VAT return is filed.
2. Show real, inspectable agent work: tool calls, verified numbers, and a visible trace.
3. Make the flow memorable through the Saqr falcon and phone-based invoice scanning.
4. Demonstrate engineering quality: tests, CI, typed contracts, and explicit error handling.

## User-facing journey

The product flow contains five screens:

| Screen | User action | System behaviour |
|---|---|---|
| Welcome | Start scanning or load the demo batch | Create a batch for one client |
| Scan | Capture with the phone camera or upload a PDF | Extract, validate, check rules, investigate findings, create field overlays where safe, update progress and VAT-at-risk total |
| Invoice detail | Read issues, evidence and recommendation; listen to Saqr when voice is enabled | Show findings, rule/source information, agent recommendation, trace and verified Saqr line |
| Batch results | Review invoices and filter by risk | Sort by risk and calculate the batch VAT-at-risk total |
| Supplier message | Choose language and open/copy a draft | Produce one consolidated draft per supplier |

The six visible workflow steps are documented in [`02-invoice-processing.md`](02-invoice-processing.md) and shown in [`assets/six-step-product-workflow.png`](assets/six-step-product-workflow.png).

## Feature scope

### P0 — must ship

| ID | Feature | Acceptance summary |
|---|---|---|
| F1 | Batch setup | Create a batch for one client; demo batch contains eight prepared invoices |
| F2 | Capture | Camera photo or PDF; up to 20 invoices per batch; resize images on device before upload |
| F3 | Extraction | Typed invoice fields; code normalizes Arabic digits; validate sums; one retry, then manual review |
| F4 | Field highlights | Boxes only for fields located by OCR word positions and matched to extracted values; never guess a box |
| F5 | Four VAT rules and risk | Required details, VAT arithmetic, AED 10,000+ check record, possible duplicate; pure functions and config-driven settings |
| F6 | Investigator agent | Up to five tool calls per finding; one action from a fixed set; short explanation; log every call |
| F7 | Number check | Validate every number in agent/Saqr text; one retry, then deterministic template |
| F8 | VAT-at-risk counter | Sum input VAT for high- and medium-risk invoices; update as each invoice finishes |
| F9 | Saqr reactions | Mood follows invoice state; one short line per invoice, based on checked explanation |
| F10 | Supplier message | One message per supplier, English or Arabic; WhatsApp click-to-chat, copy and email fallbacks |
| F11 | Test invoices and evaluation | English and bilingual invoices with injected issues and known answers; report accuracy per rule and action |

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

Do not assume the current PRD requires authentication, full multi-tenant administration, a tax filing workflow, automatic supplier sending, or a production-grade durable job queue. Add these only after an explicit scope decision.

## Demo acceptance targets

| Measure | Target | Evaluation approach |
|---|---:|---|
| Rule accuracy | ≥95% per rule | Labelled 30-invoice set; report each rule independently |
| Correct agent action | ≥85% | Compare selected action with expected action for evaluated findings |
| Unsupported numeric claims | 0 | Check all numeric tokens in agent explanation and Saqr line against computed facts |
| Photo-to-reaction time | ≤10 seconds | Upload acceptance to first usable Saqr reaction for one invoice |
| Live demo | End-to-end on phone | Public HTTPS URL; camera, result, trace when enabled, counter and supplier draft |

Do not report only one overall accuracy score. Include per-rule results and the ruleset/fixture version.

## Experience and visual identity

- Product character: Saqr (صقر), an original falcon auditor.
- Visual style: sand `#F7EEDF`, soft teal `#BFE3DC`, dark teal `#123B3A`, Plus Jakarta Sans, generous whitespace, no heavy borders.
- Risk colours: red for HIGH, amber for MEDIUM, green for CLEAR. Always show a text label; colour alone is insufficient.
- WhatsApp actions use recognisable WhatsApp green.
- Copy: short, plain sentences (under 20 words) that state the next action.
- UI disclaimer: findings are flags for review, not tax advice.

## Trust promise

The product must never trade correctness for a polished demo. Deterministic checks own rule outcomes; AI is advisory; numbers come from validated server facts; uncertain extraction becomes manual review; and missing OCR geometry means no box. See [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md).
