# 01 — System architecture

> Source: Saqr Technical Design Document v0.1, §§1.1 and 3, pp.2–6.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Architecture at a glance

![Saqr logical system architecture](assets/system-architecture.png)

**Figure source:** original PDF, page 5, Figure 1. Dashed connections represent optional P1 or user-initiated integrations.

The system is split into five major areas:

1. Mobile web client.
2. FastAPI application and invoice-processing orchestration.
3. Deterministic domain modules (normalization, arithmetic, VAT rules, risk calculation, numeric guard).
4. Persistence (SQLite/SQLAlchemy and invoice file storage for the hackathon demo).
5. External AI/OCR/voice integrations.

The browser communicates with the API over HTTPS. Provider credentials stay on the server. The LLM client wrapper should centralize provider selection, request timeouts, bounded retries, and logging.

## Current repository placement

The application directories are top-level siblings; there is no intermediate application-workspace directory. The current repository layout is:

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
  AGENTS.md             # Repository-wide AI-agent instructions
```

Use `api/` and `web/` as the working-directory roots for their respective tools and commands. Do not recreate the former nested application-directory layout. The module trees in `03-frontend-and-experience.md` and `04-backend-and-vat-rules.md` are illustrative design structures beneath these actual roots.

## Proposed technology baseline

| Layer | Proposed technology | Status / reason |
|---|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS | Proposed baseline; mobile web is sufficient for the demo |
| Animation | Framer Motion | Proposed baseline for Saqr mood transitions |
| Backend | FastAPI, Pydantic, SQLAlchemy | Proposed baseline; typed contracts and independently testable Python logic |
| Demo database | SQLite | Proposed for hackathon speed; store on persistent storage |
| LLM | One provider wrapper supporting vision, structured output and tool calling | Provider intentionally left configurable (e.g. OpenAI or Anthropic in source design) |
| OCR | Tesseract, `eng+ara`, word positions | Used for field geometry; cloud OCR is a contingency if quality is poor |
| Voice | ElevenLabs multilingual TTS | P1, not a P0 dependency |
| Frontend hosting | Vercel | Proposed target |
| API hosting | Render, Railway or Fly | Choose one persistent FastAPI host |
| CI | GitHub Actions | ruff, mypy, pytest, tsc, ESLint, production build |

These are design recommendations, not proof that the repository currently uses these technologies. Inspect the actual dependency manifests and deployment files before making changes.

## Component responsibilities and boundaries

| Component | Owns | Must not do |
|---|---|---|
| Next.js web app | Capture/upload, batch progress, invoice detail, overlays, Saqr reactions, language selection, supplier-draft actions | Hold provider secrets or decide VAT correctness |
| FastAPI API | Request validation, record creation, orchestration, stable response DTOs | Expose raw provider responses as the public API contract |
| Extraction adapter | Call vision-capable model and parse structured output into Pydantic | Treat raw model output as trusted invoice facts |
| OCR adapter | Recognized words and page-relative coordinates | Guess field boxes from text/layout |
| Rule engine | Four deterministic checks and severity mapping from versioned config | Ask an LLM to determine rule outcomes |
| Investigator | Bounded read-only investigation; one allowed action and concise explanation | Edit invoice fields, findings, severity, totals or risk |
| Number guard | Validate numeric tokens against server-owned facts and apply retry/template fallback | Allow unsupported numbers into final UI text or audio |
| Persistence | Store clients, batches, invoices, findings, traces and message drafts | Log invoice contents or provider secrets indiscriminately |

## External integrations

| Integration | Purpose | Required fallback |
|---|---|---|
| Vision LLM | Structured extraction; later, agent tool calling | One extraction retry; then manual review if still invalid. Agent failure uses deterministic recommendation template |
| Tesseract OCR | English/Arabic text and word coordinates | If text/coordinates are weak, omit box while retaining finding |
| Mock supplier JSON | Hackathon supplier lookup | Explicit “supplier data unavailable”; do not infer status |
| Similar-invoice lookup | Read-only search of batch/fixture invoices | Return no match below configured confidence threshold |
| FTA rule source | Approved legal-source excerpt/metadata for investigation trace | Source unavailable must remain explicit; agent must not invent legal citations |
| ElevenLabs TTS | Speak checked Saqr line (P1) | Keep text visible; retry/replay or remain text-only |
| WhatsApp/mailto | Open a prepared message in the user's chosen app | Copy fallback; no automated send and no WhatsApp Business API requirement |

## Main request and processing boundary

- The client uploads the file and receives created invoice IDs.
- The API owns lifecycle state and processing orchestration.
- The extraction provider returns untrusted structured data; Pydantic and deterministic validators gate it.
- OCR provides geometry independently of extraction.
- The deterministic rule engine runs before the investigator.
- The investigator can only use bounded tools and return a permitted action.
- The number guard verifies all user-facing numeric claims before returning them to the client.
- Risk totals are computed by the API.

See [`02-invoice-processing.md`](02-invoice-processing.md) for the full lifecycle, [`04-backend-and-vat-rules.md`](04-backend-and-vat-rules.md) for deterministic domain logic, and [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md) for agent boundaries.

## Proposed deployment shape

- Vercel: public HTTPS Next.js frontend.
- Render/Railway/Fly: persistent FastAPI service with CORS limited to the deployed web origin.
- SQLite: database file on a persistent disk/volume, not an ephemeral container filesystem.
- Invoice files: persistent upload volume for demo; private object storage is the proposed production direction.
- LLM/OCR/TTS: invoked from backend only, with timeouts and usage limits.

Deployment details and environment names are in [`07-quality-security-and-deployment.md`](07-quality-security-and-deployment.md).
