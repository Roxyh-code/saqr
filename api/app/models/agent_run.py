from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.common import JSONDict, created_at_col, pg_enum, timestamp_col, uuid_pk
from app.models.enums import AgentRunStatus


class AgentRun(Base):
    """One Investigator run per finding attempt, with the checked Saqr display contract."""

    __tablename__ = "agent_runs"
    __table_args__ = (
        UniqueConstraint("finding_id", "attempt_id", name="uq_agent_runs_finding_attempt"),
        ForeignKeyConstraint(
            ["invoice_id", "finding_id"],
            ["invoice_findings.invoice_id", "invoice_findings.id"],
            name="fk_agent_runs_finding_same_invoice",
            deferrable=True,
            initially="DEFERRED",
        ),
        ForeignKeyConstraint(
            ["invoice_id", "attempt_id"],
            ["processing_attempts.invoice_id", "processing_attempts.id"],
            name="fk_agent_runs_attempt_same_invoice",
            deferrable=True,
            initially="DEFERRED",
        ),
        Index("ix_agent_runs_invoice_id", "invoice_id"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False
    )
    finding_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("invoice_findings.id", ondelete="CASCADE")
    )
    attempt_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("processing_attempts.id", ondelete="SET NULL")
    )
    status: Mapped[AgentRunStatus] = mapped_column(
        pg_enum(AgentRunStatus, "agent_run_status"), nullable=False, default=AgentRunStatus.PENDING
    )
    action: Mapped[str | None] = mapped_column(Text)
    explanation: Mapped[str | None] = mapped_column(Text)
    provider: Mapped[str | None] = mapped_column(Text)
    model: Mapped[str | None] = mapped_column(Text)
    saqr_mood: Mapped[str | None] = mapped_column(Text)
    saqr_line: Mapped[str | None] = mapped_column(Text)
    # True only after the displayed line passed the server-side number guard.
    line_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    template_id: Mapped[str | None] = mapped_column(Text)
    fact_refs_json: Mapped[list[Any]] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = created_at_col()
    finished_at: Mapped[datetime | None] = timestamp_col()

    tool_calls: Mapped[list[AgentToolCall]] = relationship(
        back_populates="agent_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="AgentToolCall.sequence",
    )


class AgentToolCall(Base):
    """Ordered, redacted trace of one tool call."""

    __tablename__ = "agent_tool_calls"
    __table_args__ = (
        UniqueConstraint("agent_run_id", "sequence", name="uq_agent_tool_calls_run_sequence"),
        CheckConstraint("sequence >= 1", name="sequence_positive"),
        CheckConstraint("duration_ms IS NULL OR duration_ms >= 0", name="duration_non_negative"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    agent_run_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("agent_runs.id", ondelete="CASCADE"), nullable=False
    )
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    tool_name: Mapped[str] = mapped_column(Text, nullable=False)
    arguments_json: Mapped[JSONDict] = mapped_column(JSONB, nullable=False, default=dict)
    result_json: Mapped[JSONDict | None] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    duration_ms: Mapped[int | None] = mapped_column(Integer)

    agent_run: Mapped[AgentRun] = relationship(back_populates="tool_calls")
