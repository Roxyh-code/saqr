# Saqr

**From invoice evidence to an actionable review.**

Saqr is a mobile-first invoice review assistant for small UAE businesses and their finance teams. Instead of manually comparing every invoice field, a reviewer can capture or upload invoices, inspect review flags beside their source evidence, and prepare a clear client-facing follow-up.

Saqr combines vision extraction, independent OCR and deterministic checks. The AI explains verified findings; it does not decide tax compliance or silently repair amounts printed on an invoice.

> Development prototype. The VAT ruleset is a provisional engineering fixture, not an approved UAE tax/legal assessment. Use synthetic invoices only. Production authentication, tenant isolation and live report integration are release gates.

## Product workflow

1. Select or create a client, or explore the explicitly synthetic demo batch.
2. Capture an invoice or upload a photo/PDF (one file per invoice).
3. Read processing progress and review batch results.
4. Open a finding, inspect the canonical invoice page and confirmed evidence overlay.
5. Review Saqr's explanation and prepare a client report.
6. Review the handoff; the client decides whether to forward individual supplier notes. No automatic messages or supplier-directed sharing.

The frontend implements this journey against a typed mock API. The live backend integration is in progress; a synthetic demo is not evidence of live OCR or tax detection.

## Try the synthetic demo

Requires the Node version in [`.nvmrc`](.nvmrc). From the repository root:

```bash
cd web
npm ci
NEXT_PUBLIC_API_MODE=mock npm run dev
```

Open <http://localhost:3000>, select **Try demo batch**, then open **DEMO-003** for the VAT mismatch and its canonical-page highlight. Return to batch results, prepare a client report and inspect its preview. Synthetic browser state resets on reload. Real uploads in mock mode do not run real extraction.

For the current rehearsal script, acceptance checklist and release gates, see [Demo and release checklist](docs/28-demo-and-release-checklist.md).

## Architecture

```mermaid
flowchart TD
    UI["Next.js mobile UI"] --> API["FastAPI / typed API"]
    API --> Upload["Private upload and canonical pages"]
    Upload --> Vision["Vision model: structured source readings"]
    Upload --> OCR["Tesseract: independent text and geometry"]
    Vision --> Gate{"Source reliability gate"}
    OCR --> Gate
    Gate -->|Insufficient evidence| Review["Manual review"]
    Gate -->|Supported inputs| Rules["Deterministic VAT checks"]
    Rules --> Findings["Persisted review findings"]
    Findings --> Agent["Bounded Investigator / scoped tools"]
    Agent --> Guard["Semantic and number guards"]
    Guard -->|Verified recommendation| Report["Client report and separate supplier notes"]
    Guard -->|Unsupported| Review
    Findings --> UI
    Report --> UI
    API --> DB[("PostgreSQL")]
    UI --> Handoff["Explicit client handoff"]
```

This is the intended integrated architecture, not a claim that every arrow is live on main. See [system architecture](docs/01-system-architecture.md), [processing lifecycle](docs/02-invoice-processing.md) and [agent trust boundaries](docs/05-agent-and-trust-guardrails.md).

### Engineering principles

- **Source fidelity:** preserve printed values even when arithmetic disagrees; corroborate financial inputs against independent OCR.
- **Evidence-grounded review:** canonical page geometry links confirmed fields to findings. Uncertain coordinates are omitted rather than guessed.
- **Deterministic financial outcomes:** integer-fils arithmetic and versioned rules own findings and risk. The Investigator has read-only, finding-scoped tools, finite execution budgets and guarded EN/AR recommendations.
- **Fail closed:** unsupported inputs, failed model calls or insufficient evidence produce explicit review/fallback states; no silent live-to-mock substitution.
- **Human-controlled communication:** client summary and supplier notes stay separate. Sharing is never an automatic send; live handoff remains blocked until approved.

## Implementation and validation status

Snapshot: 6 December 2026; canonical main `08f65b2`. Open PRs are review candidates, not shipped features.

| Area | Current evidence / remaining work |
|---|---|
| Mobile capture, image/PDF staging, batch progress, invoice detail, Saqr character, report preview | Implemented frontend; synthetic UI regression tests; live and physical-device acceptance still needed |
| PostgreSQL, Alembic, private uploads and canonical pages | Implemented backend foundations; integration/migration CI; authentication/tenant isolation not established |
| Vision extraction, independent OCR, reliability, Investigator and shared budget | Standalone modules implemented; worker and persistence integration pending |
| VAT rules, processing/recovery | Ibrahim's I.04/I.05 work in feature branch; not yet on canonical main at this snapshot |
| Voice/highlight and synthetic WhatsApp composer | Upstream review [#19](https://github.com/ibrahimMohamed124/saqr/pull/19), [#20](https://github.com/ibrahimMohamed124/saqr/pull/20); physical-device tests outstanding |
| Golden OCR smoke and expanded OCR evidence | Upstream review [#21](https://github.com/ibrahimMohamed124/saqr/pull/21), [#22](https://github.com/ibrahimMohamed124/saqr/pull/22); merge OCR first and rerun golden CI |
| Evaluation dataset/harness and Investigator bridge | Fork review [#64](https://github.com/Roxyh-code/saqr/pull/64), [#65](https://github.com/Roxyh-code/saqr/pull/65); independent CI green; actual evaluation and worker wiring pending |
| Formal live API, reports, sharing and deployment | I.06 and release acceptance pending; no public production deployment claimed |

### Evaluation

The existing A.06 synthetic smoke was run locally with actual OpenAI and Tesseract: the two arithmetic samples reportedly retained their printed VAT (AED 7.50 and AED 7.00) against expected AED 7.50, with confirmed VAT geometry. These are user-reported local results, not end-to-end compliance evidence. The smoke invoices omit required details, so a successful arithmetic check does not establish a clean invoice.

The proposed 11-case dataset in fork #64 adds complete invoices, isolated arithmetic errors, missing TRN, duplicates, record context, obscured inputs, varied layout, bilingual and multi-page cases. It separates OCR-oracle, live AI extraction and observed application findings. No new accuracy, latency, cost or finding precision/recall values have been measured for that dataset.

Independent candidate CI: [evaluation #64](https://github.com/Roxyh-code/saqr/actions/runs/47602483650), [Investigator bridge #65](https://github.com/Roxyh-code/saqr/actions/runs/47602443857). Both passed Backend, Frontend and mobile Chromium/WebKit jobs. These runs do not certify physical devices or production integration.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Motion, TanStack Query |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy, Psycopg, Alembic, PostgreSQL |
| AI / documents | OpenAI Responses adapter, Tesseract OCR, Pillow, pypdfium2; bounded custom Investigator |
| Quality | pytest, Ruff, mypy, Vitest, Playwright, ESLint, TypeScript, GitHub Actions |
| Proposed release | HTTPS Next.js frontend, persistent FastAPI host, PostgreSQL, private document storage |

Package manifests and lockfiles determine versions. Browser-local speech is the voice candidate; external TTS is deferred.

## Local backend development

From the repository root:

```bash
docker compose up -d db
cd api
# Copy only if no local .env already exists.
cp .env.example .env
uv sync --locked --group dev
uv run alembic upgrade head
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

API: <http://127.0.0.1:8000/docs> · Health: <http://127.0.0.1:8000/api/v1/health>.

Frontend live mode requires `NEXT_PUBLIC_API_MODE=live` and `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1`. Do not expect the full live journey until the formal backend contracts are merged. Never expose keys in `NEXT_PUBLIC_*` variables. Use only synthetic documents in current development. See [API setup](api/README.md) and [web setup](web/README.md).

## Repository and quality checks

- `api/`: processing, rules, investigator, database and tests.
- `web/`: responsive interface, API client and browser tests.
- `docs/`: maintained architecture, product requirements, task plans, and release guidance.
- `AGENTS.md`: collaboration and agent development protocol.

From `api/`: `uv run ruff check .`, `uv run mypy app`, `uv run pytest`.
From `web/`: `npm test`, `npm run lint`, `npm run build`, `npx tsc --noEmit`, `npm run test:e2e` (install Playwright browsers first).

See [documentation map](docs/README.md), [task index](docs/plans/PLAN.md) and [deployment runbook](docs/15-deployment-runbook.md).
