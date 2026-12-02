# 07 — Quality, security, evaluation and deployment

> Source: Saqr Technical Design Document v0.1, §§9–11, pp.16–18.

> Dec 2 delta: [product updates](10-dec-2-product-updates.md) supersede conflicting v0.1 proposals for frontend planning; backend contract requires team agreement.

## Upload and file safety

- Allow only explicitly supported image and PDF MIME types.
- Validate file signatures/content; do not trust filename extensions or client-provided MIME type alone.
- Enforce the 20-invoice batch cap plus configurable per-file byte/page limits.
- The source PRD does not specify exact file-size/page limits; select and document them before demo.
- Generate server-side storage names. Never use untrusted filenames as paths.
- Store uploaded files outside the public web root.
- Resize phone images on-device while preserving orientation and legible text; avoid compression that harms OCR quality.
- Set request/provider timeouts and bounded retries. Avoid duplicate work on repeated requests.

## Data protection

- Invoice documents may include business identifiers and financial information.
- Use HTTPS, restricted storage access, server-side secrets and sanitized logs.
- Never place LLM, OCR fallback, or TTS API keys in public Next.js environment variables.
- Avoid logging full invoice images, raw OCR text, TRNs, addresses, complete supplier messages, prompts or provider credentials unless controlled redacted debugging explicitly requires it.
- Retention, deletion, data residency and authentication are not specified by the PRD. Decide before real customer use.
- A `client_id` is not a security boundary. Access control and tenant isolation need their own design before real multi-business deployment.

## Reliability and fallbacks

| Area | MVP control | Safe fallback |
|---|---|---|
| Photo-to-reaction | Target ≤10 seconds; measure each stage | Show processing state; never fabricate a partial result |
| LLM extraction | One retry; schema validation, token/time limits | `NEEDS_MANUAL_REVIEW` |
| OCR alignment | Bound page resolution and OCR time | Show finding without a box |
| Agent | At most five tools per finding; timeout; structured response | Deterministic action/template and visible trace status |
| TTS | P1; cache by checked text + voice + locale | Text-only checked Saqr line |
| Background processing | FastAPI background tasks for demo | Stale-processing recovery policy required before production |

## Risk and trust UX

- Use red/amber/green plus HIGH/MEDIUM/CLEAR text labels.
- Show evidence and the exact field/rule behind each finding, with an approved source reference when confirmed.
- State that findings are review flags, not tax advice.
- Treat manual review as a legitimate result.
- API computes VAT at risk; never double-count an invoice with multiple findings.

## Test invoice generator

Build a Python generator for English and bilingual invoices with known ground truth. Inject controlled defects for each rule and print a representative camera-demo subset. Every generated invoice should include:

- stable fixture ID;
- expected extracted fields;
- expected rule outcomes;
- expected severity;
- expected recommended action.

Keep generated evaluation documents separate from printed/camera tests so OCR/layout failures can be diagnosed independently.

## Test matrix

| Layer | Cases | Pass condition |
|---|---|---|
| Unit — normalization | Arabic-Indic/Eastern Arabic-Indic digits, whitespace, punctuation, null, malformed input | Deterministic normalization; original display preserved |
| Unit — arithmetic | Correct totals, VAT mismatch, line rounding, missing totals, invalid numeric values | Integer-fils calculation matches approved examples; inconsistent data becomes manual review after retry |
| Unit — rules | Positive/negative case for R1–R4, AED 10,000 boundary, duplicate near-match | Outcome, severity and evidence match fixture labels |
| Unit — number guard | Allowed, altered, unsupported number, Arabic digits, date, invoice number | Unsupported claim rejected; deterministic fallback is safe |
| Integration — pipeline | Upload → extract → validate → rules → agent → verify → persist → response | Correct terminal state and stage records persisted |
| Integration — resilience | LLM timeout/invalid JSON, empty OCR, invalid action, tool failure, TTS failure | No fabricated results; explicit fallback state is logged |
| Frontend — mobile | Camera permission denied, image/PDF upload, polling, overlays, EN/AR | Works on phone viewport; no broken layout or inaccessible controls |
| Evaluation — 30 invoices | Clean invoices and representative injected defects | Per-rule accuracy and agent-action accuracy reported; demo targets met or gaps disclosed |

## Evaluation report format

```text
Evaluation run: <timestamp> / ruleset: <version>
Invoices evaluated: 30
R1 required details: accuracy <...> / 30
R2 VAT arithmetic:  accuracy <...> / 30
R3 check record:    accuracy <...> / 30
R4 duplicate:       accuracy <...> / 30
Agent action:       accuracy <...> / findings
Unsupported numbers: 0 (required)
Latency p50 / p95: <...> / <...> seconds
Failures by stage: extraction <...>, OCR <...>, agent <...>
```

Do not collapse rule outcomes into one aggregate accuracy. Keep generator seed and ruleset version with each report for reproducibility.

## CI checks

- Backend: `ruff`, `mypy`, `pytest`.
- Frontend: `tsc`, ESLint, production build.
- Fast deterministic tests on every pull request.
- Full 30-invoice evaluation at least before feature freeze/demo.
- CI must use test credentials or mocked integrations; never expose production keys in logs.

## Deployment topology

| Service | Proposed target | Notes |
|---|---|---|
| Web frontend | Vercel | Public HTTPS app; configure backend base URL; expose only public configuration |
| API | Render, Railway or Fly | Persistent FastAPI service; restrict CORS to deployed web origin |
| Database | SQLite for demo | Database file on persistent disk/volume, not ephemeral filesystem |
| Invoice files | Persistent upload directory for demo | Keep outside source tree; private object storage is production direction |
| LLM/OCR/TTS | External provider APIs/local Tesseract | Backend-only calls with timeouts and usage limits |

## Environment variable names from the design

Placeholders only; never commit secret values.

```dotenv
APP_ENV=production
API_BASE_URL=https://<api-host>
WEB_ORIGIN=https://<web-host>
DATABASE_URL=sqlite:////data/saqr.db
UPLOAD_DIR=/data/uploads
MAX_BATCH_INVOICES=20
MAX_UPLOAD_BYTES=<team-defined-limit>
LLM_PROVIDER=<openai-or-anthropic>
LLM_API_KEY=<secret>
LLM_MODEL=<vision-and-tool-capable-model>
OCR_ENGINE=tesseract
TESSERACT_LANGS=eng+ara
TTS_ENABLED=false
ELEVENLABS_API_KEY=<secret>
RULESET_PATH=app/rules/config.yaml
LOG_LEVEL=INFO
```

Use platform secret settings or a secret manager. Keep the same Pydantic settings model for local development and deployment. `TTS_ENABLED` is false in the P0 baseline; enable when P1 voice is implemented.

### Local environment-file placement and working directory

- Backend template: `api/.env.example`; local file: `api/.env`. Run the API with `api/` as the process working directory. The current settings load `.env` relative to that directory, and default `DATABASE_URL`, `UPLOAD_DIR`, and `RULESET_PATH` values are relative to it as well.
- Frontend template: `web/.env.local.example`; local file: `web/.env.local`. Run Next.js commands from `web/`.
- Both application folders are top-level repository directories. Do not use the former nested application-directory paths in local commands, deployment configuration, or agent-generated file references.

## Deployment smoke test

1. Open the public HTTPS URL on a real phone; test camera permission and capture.
2. Load demo batch; confirm eight invoices and progressive states.
3. Confirm completed invoices show findings, evidence, Saqr mood and checked line.
4. Confirm the VAT-at-risk counter changes only when the API reports completed results.
5. Open the trace and verify calls/results are ordered when P1 trace UI is enabled.
6. Generate English and Arabic supplier drafts; test WhatsApp URL and Copy without automatic sending.
7. Restart API service; confirm database and uploaded files persist.
8. Run evaluation and capture the report for the demo/video.
