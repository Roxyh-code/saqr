# I.06 — API contracts, report actions and integration

**Owner:** Ibrahim · P0 · **Status:** Pending · **Dependencies:** I.02–I.05, plus frontend DTO review  
**Read:** 25 Backend contract, 06 API, 05 Report eligibility, 19 Frontend API.

Align DTOs for client, batch, invoice, page, finding, Saqr and report. Findings include message/template/boxes; AgentRun includes mood/line/line_verified/template/fact refs. Derive risk_level as HIGH/MEDIUM/null; align batch/invoice enums. Add page retrieval, separate check-record upload, failed-only retry, OPENED/COPIED event endpoint and stable error catalogue. One report per batch/language. WhatsApp recipient remains client finance contact; supplier notes are client-forwarded; never create SENT.

Replace legacy messages.py / supplier_message.py / messaging.py placeholders with reports.py / client_report.py / supplier_note.py modules during report implementation. Verify frontend decoders and OpenAPI.

Acceptance: contract tests cover every field/enum/error mapping; frontend decoders parse fixtures without silent casts; OPENED/COPIED is idempotent and not delivery; full upload → processing → page/viewer → batch → client report → handoff path passes.

Validation: API/frontend contract tests, phone smoke test and full CI.
