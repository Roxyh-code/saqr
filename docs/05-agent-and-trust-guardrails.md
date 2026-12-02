# 05 — Investigator agent and trust guardrails

> Source: Saqr Technical Design Document v0.1, §§6.7–6.9, pp.12–13 and Appendices A–B, p.20.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Agent role

The investigator is a bounded reasoning layer that runs **after** deterministic rules create a finding. It helps answer:

- Why did this finding occur?
- What should the bookkeeper do next?

It does not decide whether the finding exists and cannot edit validated invoice facts, rule outcomes, severity, VAT totals or risk.

## Tool set

| Tool | Input | Output and safety boundary |
|---|---|---|
| `supplier_lookup` | Normalized supplier name and/or TRN | Mock supplier record or explicit not-found result; read-only |
| `similar_invoices` | Supplier key, invoice number, date and amount | Candidate invoice references and match features; never force a duplicate conclusion |
| `rule_source_lookup` | Rule ID or source reference | Approved source excerpt/metadata only; unavailable source must be explicit |
| `vat_calculator` | Amounts and rates from server fact table | Deterministic result; agent must not perform free-form authoritative arithmetic |

## Hard limits and orchestration rules

- Maximum **five tool calls per finding**.
- Enforce the limit in backend orchestration code, not only in the system prompt.
- Tool schemas must be narrow and typed.
- Tools are read-only.
- Do not expose arbitrary SQL, general filesystem access, arbitrary HTTP requests or shell execution.
- Return one fixed action, concise explanation, and optionally references to known fact IDs.
- Persist calls/results in their original order with status/duration where available.
- If the agent times out or returns invalid output, use a deterministic action/template derived from the rule ID and finding evidence.

## Proposed fixed action enum

The PRD requires a fixed action list but does not define its exact values. The following list is a **proposal** from Technical Design Document v0.1 and should be approved before user-facing copy is finalized.

| Action | Use when | User-facing intent |
|---|---|---|
| `REQUEST_CORRECTED_INVOICE` | Confirmed detail/arithmetic problem the supplier can correct | Ask supplier to issue a corrected invoice |
| `REQUEST_MISSING_RECORD` | Required large-purchase verification/check record is missing, subject to approved interpretation | Ask for the supporting record |
| `VERIFY_SUPPLIER_DETAILS` | Supplier identity/TRN or available supplier information needs confirmation | Confirm supplier details before relying on invoice |
| `REVIEW_POSSIBLE_DUPLICATE` | Similar invoice candidate exists but duplication is not safe to conclude | Compare records manually |
| `MANUAL_REVIEW` | Evidence is incomplete, conflicting or not safely actionable | Review manually; do not send supplier request yet |
| `NO_ACTION` | No finding remains after deterministic checks | No correction request required under configured checks |

Do not add arbitrary free-text actions. Keep rule findings and agent recommendations as separate objects in the API and database.

## Number integrity guard

A server-built fact table is the source of truth for every numeric claim. It may contain verified amounts, counts, dates, thresholds, invoice identifiers and VAT results for the current invoice/batch.

### Required validation sequence

1. Build allowed facts from validated extraction and deterministic rule results before agent generation.
2. Validate the action against the approved enum.
3. Scan generated explanation and Saqr line for numeric tokens, including currency amounts, percentages, dates and invoice numbers.
4. Canonicalize tokens and compare them with the allowed fact table. Any unsupported or altered number fails validation.
5. Retry generation once with the allowed facts and validation failure.
6. If validation still fails, replace the text with a deterministic template. Never display or speak rejected text.
7. Generate TTS only from the final checked text. Store the checked-text hash/version with the audio cache record.

### Preferred generation contract

Prefer structured agent output instead of unconstrained prose:

```json
{
  "action": "REQUEST_CORRECTED_INVOICE",
  "explanation_template": "supplier_trn_needs_review",
  "fact_ids": ["invoice.supplier.trn_status"]
}
```

The backend resolves allowed fact IDs and renders the final localized sentence. Regex/token validation remains a final defensive check; it is not the only design safeguard.

## Supplier correction drafts

- Group open findings by normalized supplier identity to create one consolidated draft per supplier per batch.
- Populate deterministic templates using verified invoice and finding fields.
- AI may suggest concise phrasing, but final message passes the same numeric/fact validation.
- Provide English and Arabic variants.
- Keep supplier name, invoice number and requested correction grounded in invoice records.
- WhatsApp opens a URL-encoded `wa.me` click-to-chat link; the bookkeeper reviews and sends inside WhatsApp.
- Provide Copy and `mailto:` fallbacks.
- Do not automatically send messages. Do not include unrelated invoice data or another customer's information.
- Do not infer supplier phone/email details; use explicit fixture/mock data until a real source is defined.

## Trace and observability

Persist:
- provider and model metadata;
- prompt/version metadata;
- action and explanation/fallback status;
- ordered tool calls with arguments/result/status/duration, with sensitive fields redacted;
- run start/completion times;
- rule-set version and fact references needed to reproduce the result.

P1 trace UI may poll or stream the stored trace. The trace is an explanation of actual tool activity; never fabricate tool calls or results for a more impressive demo.

## Voice safety (P1)

Audio must be generated from the exact final checked line displayed in the UI. Cache by checked text/version, voice and locale. If TTS fails, keep the checked line visible and provide text-only behaviour; never synthesize rejected model text.

## Test expectations

At minimum, test valid/invalid actions, more than five requested tool calls, tool timeout/error, unavailable supplier/source results, similar-invoice ambiguity, allowed numbers, altered numbers, unsupported numbers, dates/invoice identifiers, Arabic digit normalization, retry and deterministic fallback.
