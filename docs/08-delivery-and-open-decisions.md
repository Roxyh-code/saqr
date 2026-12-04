# 08 — Delivery plan, open decisions and risks

> **Planning basis:** The supplied delivery plan, current product requirements, repository state, and unresolved engineering/product choices.

## Ownership baseline

The archived product brief and milestone table below preserve the original split. Current user-approved working allocation (Dec 3): Roxy leads frontend and AI; Ibrahim leads backend, database and deterministic business logic. Ibrahim's acceptance and daily availability remain to be confirmed; he sets his own schedule. See [PLAN](plans/PLAN.md) for task tracking.

| Area | Owner | Scope |
|---|---|---|
| Frontend and AI | Roxy | UI/camera, extraction, OCR/field alignment, reliability, Investigator, B.01–B.04 AI execution, evidence/number guard, verified bilingual text, AI evaluation, frontend deployment |
| Backend and deterministic logic | Ibrahim | DB/models/migrations, APIs, file storage, job lifecycle, normalization, integer-fils arithmetic, R1–R4 and rule tests, risk aggregation, duplicate queries, report data aggregation/persistence, B.05 backend recovery, synthetic invoice generator and backend deployment |
| Shared | Both | DTOs, legal rule/evidence requirements (Roxy defines expected cases; Ibrahim implements), golden dataset (Ibrahim generates; Roxy defines expected answers), B.02 persistence/B.05 interface, live integration, QA and submission |

## Original delivery milestone targets (not current completion status)

| Date | Backend / AI | Frontend / generator / deploy | Exit gate |
|---|---|---|---|
| Dec 1 | Repo, CI, data models, LLM client, Saqr base image | Technical doc, confirm four rules against FTA text, English invoice generator | Technical design agreed; CI runs |
| Dec 2 | Extraction, validation, OCR word positions | Bilingual layouts, API skeleton, first deploy | Printed invoice photo is extracted by the live API; updated product decisions reflected in design |
| Dec 3 | Four VAT rules with tests | Camera scan, boxes, results list | Demo batch runs end-to-end |
| Dec 4 | Investigator agent, number guard | Saqr moods, counter, invoice detail and trace | Each finding has checked recommendation and reaction |
| Dec 5 | Evaluation, fix worst misses, voice; client report API/templates | **Report to client screen** with WhatsApp-to-client handoff; README | Feature freeze; EN/AR report and forward-ready notes work without automatic delivery |
| Dec 6 | Buffer or Forger-vs-Saqr only if P0/P1 stable | Polish; camera/upload and report flow on a real phone | All checks green on live URL |
| Dec 7 | Record 3-minute video | Devpost page | Submitted by noon as planned in PRD |

## Critical path

```text
Invoice fixtures + schema
  → extraction + arithmetic validation
  → deterministic rules
  → safe result DTO
  → live camera/upload scan UI
  → agent + number guard
  → client report generator (EN/AR)
  → grouped SupplierNotes + client WhatsApp/Copy/email handoff
  → live-phone validation
```

Do not spend P0 time on Forger-vs-Saqr, CSV export or voice before a real printed invoice can pass through the core pipeline and produce a verified client report.

## P0 definition of done

- A user can open the public mobile URL, start scanning and select an existing client or create one with finance-contact details.
- Live camera scanning works on the demo phone; camera denial/unsupported behaviour shows recovery guidance and still permits image/PDF upload.
- A user can create a client batch or load the eight-invoice demo batch.
- The batch accepts at most 20 invoices and supports camera images and PDFs.
- Extraction is typed; arithmetic is independently checked; unreliable readings after at most one budgeted retry enter manual review, and reliable arithmetic defects reach R2 under agreed evidence policy.
- All four configured rules have unit tests and versioned source references confirmed by the team.
- Every finding has evidence, severity, bounded agent result or safe fallback, and a recorded tool trace.
- No unverified number appears in Saqr copy, the client report or a supplier note; the number guard has mismatch and fallback tests.
- VAT at risk is API-computed, invoice-deduplicated and incrementally updated.
- The client record stores the finance contact's name, WhatsApp and email fields according to the agreed validation policy.
- The app generates English and Arabic client reports, one per batch/language, grouping open findings by normalized supplier identity.
- Only findings requiring supplier action produce forward-ready notes; possible duplicates are mentioned as excluded; needs-judgment/manual-review items are omitted.
- WhatsApp opens a prefilled summary to the **client finance contact**; Copy and email are available; Saqr never sends automatically or contacts suppliers.
- Demo runs on a physical phone; evaluation and latency targets are met or known gaps are reported honestly.

## Open decisions — do not silently guess

| Open item | Why it matters | Needed decision |
|---|---|---|
| Exact legal meaning of R1–R4 | Technical labels do not define complete legal rules; threshold, evidence, fields, exceptions, effective dates and severity require authority-text interpretation | Product/legal owner confirms exact source and cases; engineering encodes an approved versioned ruleset |
| LLM provider/model | Must support vision, structured output and tool calls with acceptable latency/cost | Select one provider and benchmark representative English/Arabic photos |
| Arabic OCR quality | Tesseract coordinates may fail on mixed-direction layouts or low-quality photos | Evaluate bilingual fixtures; decide whether cloud OCR fallback is needed |
| Image/PDF limits | Backend implements upload limits and canonical PNG pages; frontend queue/decoder limits must agree | Reconcile aggregate multipart request limit, per-file/page limits and supported MIME types with the live frontend; see API README and [26](26-backend-execution-contract.md) |
| Authentication and tenant isolation | Multiple businesses are described but login/ownership model is undefined | Keep demo scope explicit; design auth/isolation before customer use |
| Retention and data residency | Invoices and client finance-contact details are sensitive business data | Agree storage region, retention/deletion and provider data handling before production |
| Background-job durability | FastAPI background work can be lost on process restart | B.05 requires safe stale-work detection/failure/retry for demo; full durable queue remains a production decision |
| Extraction reliability vs R2 | Incorrect source arithmetic may be rejected before R2 | Agree evidence policy and paired fixture acceptance in 04; do not infer legal tolerance |
| Harness budgets and evidence schema | Provider limits, semantic slots and retry accounting need concrete contracts | Agree B.03/B.04 typed evidence schema, measured limits, shared retry ownership and concurrency before live use |
| Idempotent mutation contract | Network retries and intentional duplicate invoices differ | Agree B.05 operation scope, key/fingerprint, conflict response, retention and retry semantics for general mutations before integration; report-event idempotency is already defined in [26](26-backend-execution-contract.md) |
| Duplicate matching policy | False positives create unnecessary exclusions or follow-up | Define candidate fields, score threshold, fixtures and cautious “possible duplicate” language |
| At-risk override semantics | Several findings can exist on one invoice | Confirm invoice-level contribution rule: remains at risk while any open HIGH/MEDIUM finding exists |
| Client finance-contact validation | The new `contact_name`, `contact_whatsapp` and `contact_email` fields need a safe UX and normalization policy | Decide required/optional fields, accepted phone format/country handling, email validation and behaviour when a channel is absent |
| Report generation contract | The paths/statuses are defined, but frontend currently requests one language and decodes one report while the candidate backend example returns both languages | Agree per-language vs dual-language generation, report-generation idempotency/regeneration and frontend DTOs before live integration; the OPENED/COPIED event payload and idempotency contract are defined in [26](26-backend-execution-contract.md) |
| Camera fallback on target phones | The UI prototype uses `getUserMedia` with a scan line; some mobile browsers may behave inconsistently | Use the live viewfinder for the demo; validate on target phones and fall back to native `<input type="file" accept="image/*" capture="environment">` only if support is unreliable |
| `ClientReport.body` composition | `SupplierNote` records remain separate child records, but the body composition is not settled | Decide whether the body contains only the client summary or also embeds supplier-note text. WhatsApp prefill uses `ClientReport.body` only; do not concatenate the notes a second time. Keep each note separately visible and copyable either way |

## Resolved backend implementation decisions

The following are no longer open schema questions: TRN-first supplier identity with conservative Arabic/English name fallback; R4 same-client cross-batch comparison with self-exclusion; R3's accepted-document-kind-derived input fact; provisional versioned rule fixtures; extracted VAT as risk principal with null preserved; missing DTO fields and lifecycle enums; private page retrieval, failed-only retry and the scoped, monotonic OPENED/COPIED report-event contract; upload byte/page/MIME rules; demo seed idempotency; PostgreSQL sessions, row locking and Alembic metadata. Normative details live in [26 — Backend execution contract](26-backend-execution-contract.md). Final legal interpretation and product-facing duplicate threshold wording remain approval gates.

## Known technical risks

- Mixed Arabic/English extraction degrades with skew, blur, glare and low resolution.
- OCR coordinate alignment can drift after client-side resize or PDF conversion; normalize against the exact page image rendered in the UI.
- LLM responses can be slow or malformed; enforce strict schemas, timeouts, retry ceilings and safe templates.
- PostgreSQL is the required database. A single API worker is an MVP background-task execution constraint, not a SQLite locking workaround.
- `getUserMedia` may fail because of permissions, browser support or insecure hosting context; maintain an upload fallback.
- Client contact data may be absent or malformed; never guess a destination and keep Copy usable.
- Saqr animation must not hide uncertainty; mood visualizes deterministic status and is not a tax judgement.

## Appendix: design implementation notes

- Keep rule outcomes and agent recommendations separate in API/database.
- Record provider/model configuration identity, prompt identity, ruleset identity and run timestamps so evaluation can be reproduced.
- Use mock supplier data and deterministic tool fixtures. External provider calls must be behind adapters so tests run offline.
- Use deterministic report templates with stable template identifiers. Store language, batch association, report status and supplier/finding grouping so a report can be reproduced.
- Product visual baseline: sand `#F7EEDF`, soft teal `#BFE3DC`, dark teal `#123B3A`, Plus Jakarta Sans, generous whitespace.
- The AED 12,450 shown in the supplied workflow is illustrative only. The app must show the amount calculated from current batch records.

## Design boundaries

This documentation is an engineering reference, not legal/tax advice. It distinguishes approved product behaviour from proposed implementation details and unresolved decisions. The client is the report recipient; reports group eligible findings by supplier and contain forward-ready supplier notes; Saqr never contacts suppliers or sends automatically. Client-contact validation, the report-generation payload and regeneration behaviour, WhatsApp prefill composition, camera fallback details, and exact legal interpretations of the VAT rules remain subject to explicit confirmation. OPENED/COPIED event persistence and idempotency are defined in [26](26-backend-execution-contract.md).

A.01 establishes a provider-neutral candidate extraction boundary without selecting a provider/model. Evaluate representative redacted retail receipts and simplified tax invoices as well as synthetic A4 invoices in A.06; reading a receipt is not proof that it is a valid tax invoice. Do not apply full-invoice mandatory-field rules without the approved document-type applicability policy.
