# Saqr API

## Local PostgreSQL and API

From the repository root, start PostgreSQL:

```bash
docker compose up -d db
```

Then run the API from `api/`:

```bash
cp .env.example .env
uv sync --locked --group dev
uv run alembic upgrade head
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

The default `DATABASE_URL` targets the PostgreSQL Compose service. PostgreSQL is required; SQLite is not a supported fallback. The application and Alembic read `DATABASE_URL` through the same Settings model.

## Private invoice uploads

Invoice pages and R3 supporting records are stored outside the frontend public web root under `UPLOAD_DIR` (default: `api/data/uploads` when the API is started from this directory). Storage keys are opaque server-generated values; original upload names are metadata only and are never used as filesystem paths. Do not expose `UPLOAD_DIR` through a static-file mount. Runtime upload data is ignored by Git.

`POST /api/v1/batches/{batch_id}/invoices` accepts repeated multipart `files` parts: PDF, JPEG, PNG or WebP. Current engineering limits are 20 MiB per file, 20 MiB aggregate per multipart request plus bounded encoding overhead, 30 pages per PDF, 20 megapixels per canonical page and 20 invoices per batch. A request can contain multiple smaller files; split larger upload queues across requests. A multipage PDF is one invoice. PDF pages are rendered as canonical PNG at 144 DPI; raster EXIF orientation is applied before dimensions are stored. The canonical dimensions correspond to the page bytes returned by `GET /api/v1/invoices/{invoice_id}/pages/{page_index}`. Page indexes are zero-based.

Supporting R3 records use the separate `POST /api/v1/invoices/{invoice_id}/check-records` endpoint and are stored privately in their original supported format. The page endpoint returns `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

This demo API does not yet provide authentication or tenant isolation. A private filesystem path and private API route are not an authorization boundary; use synthetic data only until those controls are designed and implemented. General upload idempotency semantics also remain open; uploads do not currently implement an idempotency key.

## Checks

```bash
uv run pytest -q -rs
uv run ruff check .
uv run mypy app
uv run alembic check
```

PostgreSQL persistence, private invoice uploads, canonical page retrieval and separate CheckRecord uploads are implemented. Deterministic VAT services, processing/recovery orchestration and report APIs remain tracked in I.04–I.06. The VAT YAML is a provisional engineering fixture, not an approved legal ruleset. See `docs/26-backend-execution-contract.md` and `docs/plans/PLAN.md`.

## Migrations

```bash
uv run alembic upgrade head      # apply
uv run alembic current           # verify
uv run alembic revision --autogenerate -m "describe change"   # review manually before applying
```

Do not use `Base.metadata.create_all()` for deployed startup. Run Alembic migrations before release.
