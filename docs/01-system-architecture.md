# 01 — System architecture

> **Design basis:** The approved product requirements and current repository structure. This document defines the proposed system boundaries; unresolved implementation choices remain explicit in [`08-delivery-and-open-decisions.md`](08-delivery-and-open-decisions.md).

## Architecture at a glance

![Saqr logical system architecture](assets/architecture.png)

The diagram shows the proposed target architecture: an API-owned processing pipeline, report generation, `ClientReport` / `SupplierNote` persistence, and user-controlled hand-off to the client. These report components are not yet implemented in the current repository; use the text below as the proposed component and communication contract.

The system is split into six major areas:

1. Mobile web client.
2. FastAPI application and invoice-processing orchestration.
3. Deterministic domain modules (normalization, arithmetic, VAT rules, risk calculation, numeric guard).
4. Bounded investigator agent and its read-only tools.
5. Client-report generation (one report per batch and language, with supplier notes nested under the report).
6. Persistence (PostgreSQL/SQLAlchemy and private invoice file storage) plus external AI/OCR/voice integrations.

The browser communicates with the API over HTTPS. Provider credentials stay on the server. The LLM client wrapper should centralize provider selection, request timeouts, bounded retries, and logging.

## Harness boundaries (proposed refinement)

The existing modular FastAPI pipeline remains the architecture; no new service, agent framework or infrastructure is required. Distinguish application orchestration, model reasoning, tool execution and persistent state.

- Application harness: explicit processing transitions, scoped access, idempotency and recovery (B.05), shared execution budgets (B.04), provider adapters and stage telemetry (9.05).
- Investigator harness: finding-scoped context (B.01), authoritative run events (B.02), typed allowlisted tool routing, evidence/semantic validation and deterministic rendering (B.03), final number guard/fallback. The LLM proposes actions; application code enforces all business constraints. Python or an explicit graph runtime is acceptable if the same acceptance tests pass.
- Extraction reliability and VAT validity are separate gates; see [04](04-backend-and-vat-rules.md#normalization-and-arithmetic-validation). Preserve source values, deterministic rule outcomes and server-owned risk.
- Persistence and observability are separate from model context; use existing database and structured logs for demo. Evaluation harness (9.08) is an offline/controlled runner against synthetic ground truth, not a production agent decision-maker.

See [05](05-agent-and-trust-guardrails.md), [02](02-invoice-processing.md), [07](07-quality-security-and-deployment.md) and [PLAN](plans/PLAN.md) for owning contracts. This is a target design, not evidence of implemented backend functionality.

## Current repository placement

The application directories are top-level siblings; there is no intermediate application-workspace directory. The repository layout is:

```text
saqr/
  api/                  # FastAPI project root
    app/                # Python application package
    tests/              # API tests
    migrations/         # Database migrations
    pyproject.toml
    uv.lock
    .env.example
  web/                  # Next.js project root
    src/                # Frontend source
    public/             # Static frontend assets
    package.json
    package-lock.json
    .env.local.example
  docs/                 # Product and engineering documentation
  .github/              # GitHub Actions, Dependabot and PR template
  AGENTS.md             # Repository-wide AI-agent instructions
```

Use `api/` and `web/` as the working-directory roots for their respective tools and commands. Do not recreate the former nested application-directory layout. The module trees in `03-frontend-and-experience.md` and `04-backend-and-vat-rules.md` are design targets beneath these actual roots.

## Proposed technology baseline

| Layer | Proposed technology | Status / reason |
|---|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS | Current repository baseline; mobile web is sufficient for the demo |
| Animation | Motion for React (`motion`) | Installed in the current web manifest; use for Saqr mood transitions if needed |
| Backend | FastAPI, Pydantic, SQLAlchemy | Current repository dependency baseline; typed contracts and independently testable Python logic |
| Database | PostgreSQL | Required for local development, CI and deployment; use persistent storage |
| LLM | One provider wrapper supporting vision, structured output and tool calling | Provider intentionally configurable; inspect the actual adapter and selected provider before implementation |
| OCR | Tesseract, `eng+ara`, word positions | Repository has an empty Tesseract adapter placeholder; verify implementation and installed language data before use |
| Voice | ElevenLabs multilingual TTS | P1; repository has an adapter placeholder, not proof of a configured provider |
| Frontend hosting | Vercel | Proposed target; not a confirmed deployment decision |
| API hosting | Render, Railway or Fly | Choose one persistent FastAPI host |
| CI | GitHub Actions | Current workflows target Ruff, mypy, pytest, TypeScript, ESLint and production build |

These are technology baselines, not proof that every end-to-end feature is implemented or deployed. Inspect the actual dependency manifests and provider configuration before making changes.

## Component responsibilities and boundaries

| Component | Owns | Must not do |
|---|---|---|
| Next.js web app | Client selection, capture/upload, batch progress, invoice detail, overlays, Saqr reactions, client report preview, client WhatsApp/copy/email actions | Hold provider secrets, decide VAT correctness, or address a supplier directly |
| FastAPI API | Request validation, client/batch/invoice/report records, orchestration, stable response DTOs | Expose raw provider responses as the public API contract |
| Extraction adapter | Call vision-capable model and parse structured output into Pydantic | Treat raw model output as trusted invoice facts |
| OCR adapter | Recognized words and page-relative coordinates | Guess field boxes from text/layout |
| Rule engine | Four deterministic checks and severity mapping from versioned config | Ask an LLM to determine rule outcomes |
| Investigator | Bounded read-only investigation; one allowed action and concise explanation | Edit invoice fields, findings, severity, totals or risk; write/send messages |
| Number guard | Validate numeric tokens against server-owned facts and apply retry/template fallback | Allow unsupported numbers into final UI text, audio, client report or supplier note |
| Client-report generator | Deterministic EN/AR client summary and forward-ready supplier notes from eligible findings | Contact suppliers, invent client contact data, include manual-review items, or bypass the number guard |
| Persistence | Store clients/contact details, batches, invoices, findings, traces, client reports and supplier notes | Log invoice contents, contact details, complete reports or provider secrets indiscriminately |

## Communication model — mandatory boundary

- The report recipient is the **client's finance contact**, stored on the `Client` record.
- WhatsApp opens a `wa.me` link addressed only to `Client.contact_whatsapp`; email opens a `mailto:` draft addressed only to `Client.contact_email`.
- Use the verified `ClientReport.body` once for WhatsApp prefill; whether the server body includes supplier-note text remains open in [08](08-delivery-and-open-decisions.md#open-decisions--do-not-silently-guess). Do not concatenate notes again.
- Copy remains available even if a contact field or external app is unavailable.
- `SupplierNote` is forward-ready text displayed under the client report. The client decides whether and when to forward it to a supplier.
- Saqr does not send automatically and does not create WhatsApp/email links addressed to suppliers. No WhatsApp Business API is required for this click-to-chat handoff.

## External integrations

| Integration | Purpose | Required fallback |
|---|---|---|
| Vision LLM | Structured extraction; bounded agent reasoning/tool calling | At most one targeted extraction retry within B.04; manual review if source reliability remains inadequate. Agent failure uses deterministic recommendation template |
| Tesseract OCR | English/Arabic text and word coordinates | If text/coordinates are weak, omit box while retaining finding |
| Mock supplier JSON | Hackathon supplier lookup for investigation | Explicit “supplier data unavailable”; do not infer supplier status or contact details |
| Similar-invoice lookup | Read-only search of batch/fixture invoices | Return no match below configured confidence threshold |
| FTA rule source | Approved legal-source excerpt/metadata for investigation trace | Source unavailable must remain explicit; agent must not invent legal citations |
| ElevenLabs TTS | Speak checked Saqr line (P1) | Keep text visible; retry/replay or remain text-only |
| WhatsApp / `mailto:` | Open a user-controlled hand-off to the **client finance contact** | Copy remains available. User reviews and sends; not automated delivery. Supplier notes are for the client to forward. WhatsApp prefill composition remains open. |

## Main request and processing boundary

- The client uploads an invoice file; the API owns lifecycle state and processing orchestration.
- Extraction output is untrusted until Pydantic and deterministic validators accept it.
- OCR provides geometry independently of extraction.
- The deterministic rule engine runs before the investigator.
- The investigator can only use bounded read-only tools and return a permitted action.
- The number guard verifies generated explanations and all report text against the server fact table.
- The report service groups eligible open findings by normalized supplier identity, creates one client report per batch/language, and creates one supplier note per supplier that needs supplier action.
- Risk totals are computed by the API.

See [`02-invoice-processing.md`](02-invoice-processing.md) for the lifecycle, [`04-backend-and-vat-rules.md`](04-backend-and-vat-rules.md) for deterministic domain logic, [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md) for report eligibility and agent boundaries, and [`06-data-model-and-api.md`](06-data-model-and-api.md) for the report schema and endpoints.

## Proposed deployment shape

- Vercel: public HTTPS Next.js frontend.
- Render/Railway/Fly: persistent FastAPI service with CORS limited to the deployed web origin.
- PostgreSQL: persistent managed or container-backed database; configure through DATABASE_URL and apply Alembic migrations before serving traffic.
- Invoice files: persistent upload volume for demo; private object storage is the proposed production direction.
- LLM/OCR/TTS: invoked from backend only, with timeouts and usage limits.

PostgreSQL is the only supported relational database. Session, migration and concurrency requirements are defined in [25 — Backend execution contract](25-backend-execution-contract.md). Deployment details are in [07](07-quality-security-and-deployment.md).
