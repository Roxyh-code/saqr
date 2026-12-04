from app.core.config import get_settings
from app.db.base import Base
from app.db.session import MAX_OVERFLOW, POOL_SIZE, create_db_engine


def test_engine_uses_postgres_url_finite_pool_and_pre_ping() -> None:
    engine = create_db_engine(get_settings().database_url)
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg"
        assert engine.pool.size() == POOL_SIZE  # type: ignore[attr-defined]
        assert engine.pool._max_overflow == MAX_OVERFLOW  # type: ignore[attr-defined]
        assert engine.pool._pre_ping is True  # type: ignore[attr-defined]
    finally:
        engine.dispose()


def test_default_database_url_is_not_sqlite() -> None:
    assert get_settings().database_url.startswith("postgresql+psycopg://")


def test_alembic_target_metadata_is_populated_after_models_import() -> None:
    import app.models  # noqa: F401

    assert len(Base.metadata.tables) == 14
