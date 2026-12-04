from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.common import created_at_col, uuid_pk

if TYPE_CHECKING:
    from app.models.batch import Batch


class Client(Base):
    """Accounting-firm client. Contact fields identify the report recipient, not a supplier."""

    __tablename__ = "clients"
    __table_args__ = (
        CheckConstraint("length(trim(display_name)) > 0", name="display_name_not_blank"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    contact_name: Mapped[str | None] = mapped_column(Text)
    contact_whatsapp: Mapped[str | None] = mapped_column(Text)
    contact_email: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = created_at_col()

    batches: Mapped[list[Batch]] = relationship(
        back_populates="client", cascade="all, delete-orphan", passive_deletes=True
    )
