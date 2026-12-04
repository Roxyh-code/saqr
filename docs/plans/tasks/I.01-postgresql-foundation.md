# I.01 — PostgreSQL foundation and migrations

**Owner:** Ibrahim · P0 · **Status:** Merged (PR #12; GitHub Actions PostgreSQL migration validation passed) · **Dependencies:** None

**Read:** 26 Backend contract, 06 Data/API, 07 Deployment.

Goal: use PostgreSQL only for local development, CI and deployment, with shared SQLAlchemy sessions and working Alembic metadata.

Scope: add psycopg 3 binary driver and regenerate uv.lock with pinned uv; implement settings-driven engine/session with pool_pre_ping and finite pool; create shared Declarative Base and import all mapped models; read Alembic URL from same Settings/DATABASE_URL; use root Compose PostgreSQL service and healthy PostgreSQL CI service; document startup/migration/shutdown.

Sequence: inspect uv/manifests; add driver and lock; implement engine/session; implement Base.metadata; configure Alembic; test upgrade/current/downgrade against disposable PostgreSQL; document evidence.

Acceptance: fresh checkout starts PostgreSQL with Compose and runs uv sync --locked; API/Alembic use same URL; Alembic metadata populates after I.02; CI uses PostgreSQL; no SQLite/WAL/BEGIN IMMEDIATE remains in active config; no deployed create_all().

Validation from api/: uv lock --check, uv sync --locked, Ruff, mypy, pytest, alembic upgrade head and alembic current.

## Implementation notes

Already present before this task: Compose PostgreSQL service, PostgreSQL CI service, `postgresql+psycopg` defaults in Settings/`.env.example`/`alembic.ini`. Added: `app/db/base.py` (single Base, naming convention), `app/db/session.py` (finite pool, `pool_pre_ping`, request-scoped `get_session`, background `session_scope`), `migrations/env.py` reading `Settings.database_url` and `Base.metadata`. The psycopg dependency and lockfile are added with `uv add "psycopg[binary]"` (needs network).
## Validation evidence

- `uv lock --check`: passed.
- `uv sync --locked`: passed.
- `uv run ruff check .`: passed.
- `uv run mypy app`: passed, 55 source files.
- Full API test suite: 18 passed.
- Alembic downgrade/upgrade cycle: passed twice.
- Circular foreign key verified through PostgreSQL `pg_constraint`.
- PostgreSQL 17 was also started through Docker Compose using a local port-5433 override because host port 5432 was already occupied; `pg_isready` reported accepting connections. The base Compose port mapping still uses host port 5432.
