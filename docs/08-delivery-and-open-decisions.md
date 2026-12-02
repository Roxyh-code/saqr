# 08 — Delivery plan, open decisions and risks

> Source: Saqr Technical Design Document v0.1, §§12–13 and Appendices A–B, pp.18–20.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Ownership baseline

The product brief assigns Roxy to backend/AI and the teammate to invoice generator, frontend and deployment. The split is subject to final team confirmation.

| Area | Initial owner | Features |
|---|---|---|
| Backend and AI | Roxy | Extraction, validation, OCR word positions, rules, agent, number guard, evaluation/voice |
| Generator, frontend and deploy | Teammate | Invoice generator, camera flow, field drawing, Saqr UI, counter, detail/results/messages, deploy |

Do not assume this allocation remains current if the team has changed assignments.

## Milestones from the source plan

| Date | Backend / AI | Frontend / generator / deploy | Exit gate |
|---|---|---|---|
| Dec 1 | Repo, CI, data models, LLM client, Saqr base image | Technical doc, confirm four rules against FTA text, English invoice generator | Technical design agreed; CI runs |
| Dec 2 | Extraction, validation, OCR word positions | Bilingual layouts, API skeleton, first deploy | Printed invoice photo extracted by live API |
| Dec 3 | Four VAT rules with tests | Camera scan, boxes, results list | Demo batch runs end-to-end |
| Dec 4 | Investigator agent, number guard | Saqr moods, counter, invoice detail and trace | Each finding has checked recommendation and reaction |
| Dec 5 | Evaluation, fix worst misses, voice | Supplier messages, WhatsApp link, README | Feature freeze; core flow stable |
| Dec 6 | Buffer or Forger-vs-Saqr only if P0/P1 stable | Polish and phone load test | All checks green on live URL |
| Dec 7 | Record 3-minute video | Devpost page | Submission by noon as planned in PRD |

## Critical path

```text
Invoice fixture + schema
  → extraction + arithmetic validation
  → deterministic rules
  → safe result DTO
  → scan UI
  → agent + number guard
  → supplier message
  → live-phone validation
```

Do not spend P0 time on Forger-vs-Saqr, CSV export or voice before a real printed invoice can pass through the core pipeline.

## P0 definition of done

- A user can create a client batch or load the eight-invoice demo batch from a public mobile URL.
- The batch accepts at most 20 invoices and supports camera images and PDFs.
- Extraction is typed; arithmetic is independently checked; one retry ends in a clear manual-review state when required.
- All four configured rules have unit tests and versioned source references confirmed by the team.
- Every finding has evidence, severity, bounded agent result or safe fallback, and a recorded tool trace.
- No unverified number appears in Saqr copy; number guard has mismatch and fallback tests.
- VAT at risk is API-computed, invoice-deduplicated and incrementally updated.
- Supplier draft can be generated in English and Arabic and opened in WhatsApp or copied.
- Demo runs on a physical phone; evaluation and latency targets are met or known gaps are reported honestly.

## Open decisions — do not silently guess

| Open item | Why it matters | Needed decision |
|---|---|---|
| Exact legal meaning of R1–R4 | Technical labels do not define complete legal rules; threshold, evidence, fields, exceptions, effective dates and severity require authority-text interpretation | Product/legal owner confirms exact source and cases; engineering encodes an approved versioned ruleset |
| LLM provider/model | Must support vision, structured output and tool calls with acceptable latency/cost | Select one provider and benchmark representative English/Arabic photos |
| Arabic OCR quality | Tesseract coordinates may fail on mixed-direction layouts or low-quality photos | Evaluate bilingual fixtures; decide whether cloud OCR fallback is needed |
| Image/PDF limits | 20 invoices is specified, but bytes/pages/accepted detail are not | Set upload byte/page limits and supported MIME types |
| Authentication and tenant isolation | Multiple businesses are described but login/ownership model is undefined | Keep demo scope explicit; design auth/isolation before customer use |
| Retention and data residency | Invoices contain financial/business data | Agree storage region, retention/deletion and provider data handling before production |
| Background-job durability | FastAPI background work can be lost on process restart | Accept demo limitation or add durable queue/recovery for production |
| Duplicate matching policy | False positives create unnecessary supplier follow-up | Define candidate fields, score threshold, fixtures and cautious “possible duplicate” language |
| At-risk override semantics | Several findings can exist on one invoice | Confirm invoice-level contribution rule: remains at risk while any open HIGH/MEDIUM finding exists |
| Supplier identity/contact data | Supplier message is required but source/contact origin is undefined | Use explicit fixtures/mock data; do not infer phone/email details |
| File size/page cap | Exact value absent from source | Agree and document before demo |
| VAT rounding/tolerance | Arithmetic examples and rounding convention are not specified | Confirm authoritative/accounting examples and store policy in config |

## Known technical risks

- Mixed Arabic/English extraction degrades with skew, blur, glare and low resolution.
- OCR coordinate alignment can drift after client-side resize or PDF conversion; normalize against the exact page image rendered in the UI.
- LLM responses can be slow or malformed; enforce strict schemas, timeouts, retry ceilings and safe templates.
- SQLite is suitable for a single demo instance, not a production concurrency/access-control/backup solution.
- Saqr animation must not hide uncertainty; mood visualizes deterministic status and is not a tax judgement.

## Appendix: design implementation notes

- Keep rule outcomes and agent recommendations separate in API/database.
- Version provider prompts and model settings; record model name, prompt version, ruleset version and run timestamps for reproducible evaluation.
- Use mock supplier data and deterministic tool fixtures. External provider calls must be behind adapters so tests run offline.
- Product visual baseline: sand `#F7EEDF`, soft teal `#BFE3DC`, dark teal `#123B3A`, Plus Jakarta Sans, generous whitespace.
- The AED 12,450 shown in the supplied workflow is illustrative only. The app must show the amount calculated from current batch records.

## Source limitations

This document set is an engineering reference, not legal/tax advice. The original Technical Design Document v0.1 also labels its stack choices, route contracts, schema layout, severity map and some thresholds as proposals/placeholders. Confirm decisions with the project team before turning them into irreversible implementation assumptions.
