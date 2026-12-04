# Saqr

Mobile-first invoice auditing experience for small UAE businesses.

## Repository layout

- `api/` — FastAPI backend, invoice-processing domain, tests, and migrations.
- `web/` — Next.js + TypeScript + Tailwind frontend.
- `docs/` — maintained product and engineering reference for developers and AI agents.
- `.github/` — CI workflows and repository automation.
- `AGENTS.md` — repository-wide operating instructions for AI coding agents.

## Local development

Start the required local PostgreSQL database from the repository root:

```bash
docker compose up -d db
```

PostgreSQL is the only supported relational database. Then run the API from the `api/` directory (Terminal 1):

```bash
cd api
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

Run the frontend from the `web/` directory (Terminal 2):

```bash
cd web
npm ci
cp .env.local.example .env.local
npm run dev
```

API docs: <http://127.0.0.1:8000/docs><br>
API health: <http://127.0.0.1:8000/api/v1/health><br>
Frontend: <http://localhost:3000>

For frontend-only development set NEXT_PUBLIC_API_MODE=mock in web/.env.local. The synthetic API is not a real VAT or OCR engine. Run npm test from web/ for unit/component checks; see the web README for browser tests. Welcome, client selection/search and client creation are implemented. Demo entry and the initial batch progress route are implemented against the provisional API. Live camera, local image/PDF staging, preprocessing and multipart upload are implemented against the provisional batch API; full progress/results, AI extraction and reporting remain planned; live API integration is pending. Use synthetic data only in mock mode. See the [current task index](docs/plans/PLAN.md) for progress and validation gaps.

See [`api/README.md`](api/README.md), [`web/README.md`](web/README.md), and [`docs/README.md`](docs/README.md) for details.
