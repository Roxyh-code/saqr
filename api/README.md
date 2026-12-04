# Saqr API

## Local PostgreSQL

From the repository root, start the local database:

```bash
docker compose up -d db
```

Then run the API from api/ (Terminal 1):

```bash
cp .env.example .env
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

The default DATABASE_URL targets the PostgreSQL Compose service. PostgreSQL is required; SQLite is not a supported fallback. Apply schema migrations using `uv run alembic upgrade head` before starting the API.

## Checks

```bash
uv run pytest
uv run ruff check .
uv run mypy app
```

PostgreSQL models, database sessions and Alembic migration support are implemented. Domain services and API routes remain scaffolds where implementation is pending. The VAT YAML is a provisional engineering fixture, not an approved legal ruleset. See docs/26-backend-execution-contract.md and docs/plans/PLAN.md.

## Migrations

```bash
uv run alembic upgrade head      # apply
uv run alembic current           # verify
uv run alembic revision --autogenerate -m "describe change"   # then review by hand
```

Alembic and the app both read `DATABASE_URL`; `alembic.ini`'s URL is ignored.
