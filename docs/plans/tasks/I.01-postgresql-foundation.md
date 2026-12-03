# I.01 — PostgreSQL foundation and migrations

**Owner:** Ibrahim · P0 · **Status:** Pending · **Dependencies:** None  
**Read:** 26 Backend contract, 06 Data/API, 07 Deployment.

Goal: use PostgreSQL only for local development, CI and deployment, with shared SQLAlchemy sessions and working Alembic metadata.

Scope: add psycopg 3 binary driver and regenerate uv.lock with pinned uv; implement settings-driven engine/session with pool_pre_ping and finite pool; create shared Declarative Base and import all mapped models; read Alembic URL from same Settings/DATABASE_URL; use root Compose PostgreSQL service and healthy PostgreSQL CI service; document startup/migration/shutdown.

Sequence: inspect uv/manifests; add driver and lock; implement engine/session; implement Base.metadata; configure Alembic; test upgrade/current/downgrade against disposable PostgreSQL; document evidence.

Acceptance: fresh checkout starts PostgreSQL with Compose and runs uv sync --locked; API/Alembic use same URL; Alembic metadata populates after I.02; CI uses PostgreSQL; no SQLite/WAL/BEGIN IMMEDIATE remains in active config; no deployed create_all().

Validation from api/: uv lock --check, uv sync --locked, Ruff, mypy, pytest, alembic upgrade head and alembic current.
