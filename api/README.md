# Saqr API

```bash
cp .env.example .env
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

Run checks:

```bash
uv run pytest
uv run ruff check .
uv run mypy app
```

The database, migrations, domain modules, adapters, and route modules are scaffolded for implementation. Do not treat the VAT configuration placeholder as approved legal logic.
