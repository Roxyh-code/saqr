# Saqr

Mobile-first invoice auditing experience for UAE small businesses.

## Repository layout

- `apps/web` — Next.js + TypeScript + Tailwind frontend.
- `apps/api` — FastAPI backend and deterministic invoice-processing domain.
- `docs` — task-oriented product and technical reference library.
- `AGENTS.md` — instructions for AI coding agents.

## Local development

Run the API and frontend in separate terminals:

```bash
make api
make web
```

API docs: <http://127.0.0.1:8000/docs>
API health: <http://127.0.0.1:8000/api/v1/health>
Frontend: <http://localhost:3000>

See `apps/api/README.md`, `apps/web/README.md`, and `docs/README.md` for details.
