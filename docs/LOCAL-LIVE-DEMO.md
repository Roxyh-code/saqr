# Local live detection rehearsal — temporary branch only

Use **integration/live-demo**, not integration/demo (which remains the synthetic full-flow rehearsal). This includes Ibrahim's unmerged I.04/I.05 work; do not deploy or merge this temporary bridge. No auth/tenant isolation; use generated synthetic images only, never actual customer receipts. A configured OpenAI model receives the uploaded synthetic image. Run the API bound to loopback and disable proxy headers. Do not expose using a tunnel or port forwarding.

## Setup

From the repo root, after saving local changes:
```bash
git fetch origin
git switch --track origin/integration/live-demo
docker compose up -d db
```

From api/ (separate terminal):
```bash
test -f .env || cp .env.example .env
uv sync --locked --group dev
uv run alembic upgrade head
tesseract --list-langs
```

Install Tesseract if absent (Mac: brew install tesseract; English is sufficient for the golden English fixture). Edit api/.env locally; do not commit keys:
```dotenv
APP_ENV=development
LLM_PROVIDER=openai
LLM_MODEL=<your available vision-capable structured-output model>
LLM_API_KEY=<your key>
OCR_ENGINE=tesseract
TESSERACT_LANGS=eng
PROCESSING_OUTPUT_TOKENS_PER_CALL=2048
PROCESSING_TOTAL_OUTPUT_TOKENS=4096
```
For Arabic receipts install corresponding language data first. Use a fresh local development database and upload directory if previous data are valuable; do not apply migrations to production. Generate two synthetic files:
```bash
uv run python -m app.services.extraction_demo --generate-only --output-dir ./data/demo-golden
uv run python -m app.services.extraction_demo
SAQR_LOCAL_LIVE_DEMO=1 uv run uvicorn app.local_live_demo:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Frontend in another terminal from repo root:
```bash
cd web
npm ci
NEXT_PUBLIC_API_MODE=live NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1 NEXT_PUBLIC_LOCAL_LIVE_DEMO=true npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open http://127.0.0.1:3000, Start scanning, create a synthetic client, upload api/data/demo-golden/mismatch.png alone, wait for terminal status, inspect extracted fields, findings, canonical highlight and Listen to Saqr. Expected VAT total 7.00 vs 7.50 only if source gate accepts. If manual review, inspect reliability issues; if failed, inspect sanitized processing error. Do not fabricate findings or retry blindly. Test correct.png separately. This bridge intentionally has no live report generation/handoff; use integration/demo in mock mode for the synthetic full report and WhatsApp workflow.

## Scope

The local bridge is explicitly opted in, development and loopback only, with exact Host and Origin checks. Not authorization. Production server app remains unchanged. I.06 owner must replace this bridge with authenticated DTO/API and report implementation. Real provider and physical device verification are still required; CI alone does not prove live model performance.

## Field evidence update (9.03)

After pulling latest integration/live-demo, restart both servers and upload a new synthetic batch. Old persisted attempts do not rerun automatically. Exact recognized labels, uniquely aligned split OCR rows and five/six-column tables have wider coverage; an individually verified VAT discrepancy can be displayed and spoken even while another field needs review. Unsupported tables, ambiguous/conflicting amounts, unknown currency and unresolved warnings remain review-only; no model-only arithmetic verdict. The original user-uploaded layouts were not supplied for regression. Use the synthetic golden PNG first, then authorized redacted variations.
