from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.common import created_at_col, pg_enum, timestamp_col, uuid_pk
from app.models.enums import IdempotencyStatus


class IdempotencyRecord(Base):
    """Scoped mutation identity. Unique (client, operation, scope resource, key).

    scope_resource_id is NOT NULL so the unique constraint is enforceable (PostgreSQL treats
    NULLs as distinct). Client-level operations pass the client id as their scope.
    """

    __tablename__ = "idempotency_records"
    __table_args__ = (
        UniqueConstraint(
            "client_id",
            "operation",
            "scope_resource_id",
            "key",
            name="uq_idempotency_records_scope_key",
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    client_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"), nullable=False
    )
    operation: Mapped[str] = mapped_column(Text, nullable=False)
    scope_resource_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    key: Mapped[str] = mapped_column(Text, nullable=False)
    request_fingerprint: Mapped[str] = mapped_column(Text, nullable=False)
    resource_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    status: Mapped[IdempotencyStatus] = mapped_column(
        pg_enum(IdempotencyStatus, "idempotency_status"),
        nullable=False,
        default=IdempotencyStatus.IN_PROGRESS,
    )
    created_at: Mapped[datetime] = created_at_col()
    expires_at: Mapped[datetime | None] = timestamp_col()
