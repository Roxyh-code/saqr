"""Enforce same-invoice ownership for current attempts and AgentRuns.

Revision ID: 4a7f31d2c9e6
Revises: 22810f597f15
Create Date: 2026-12-04
"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "4a7f31d2c9e6"
down_revision: str | Sequence[str] | None = "22810f597f15"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add composite keys and deferred ownership constraints."""
    op.create_unique_constraint(
        "uq_processing_attempts_invoice_id_id",
        "processing_attempts",
        ["invoice_id", "id"],
    )
    op.create_unique_constraint(
        "uq_invoice_findings_invoice_id_id",
        "invoice_findings",
        ["invoice_id", "id"],
    )
    op.create_foreign_key(
        "fk_invoices_current_attempt_same_invoice",
        "invoices",
        "processing_attempts",
        ["id", "current_attempt_id"],
        ["invoice_id", "id"],
        deferrable=True,
        initially="DEFERRED",
    )
    op.create_foreign_key(
        "fk_agent_runs_finding_same_invoice",
        "agent_runs",
        "invoice_findings",
        ["invoice_id", "finding_id"],
        ["invoice_id", "id"],
        deferrable=True,
        initially="DEFERRED",
    )
    op.create_foreign_key(
        "fk_agent_runs_attempt_same_invoice",
        "agent_runs",
        "processing_attempts",
        ["invoice_id", "attempt_id"],
        ["invoice_id", "id"],
        deferrable=True,
        initially="DEFERRED",
    )


def downgrade() -> None:
    """Remove composite ownership constraints and keys."""
    op.drop_constraint(
        "fk_agent_runs_attempt_same_invoice", "agent_runs", type_="foreignkey"
    )
    op.drop_constraint(
        "fk_agent_runs_finding_same_invoice", "agent_runs", type_="foreignkey"
    )
    op.drop_constraint(
        "fk_invoices_current_attempt_same_invoice", "invoices", type_="foreignkey"
    )
    op.drop_constraint(
        "uq_invoice_findings_invoice_id_id", "invoice_findings", type_="unique"
    )
    op.drop_constraint(
        "uq_processing_attempts_invoice_id_id", "processing_attempts", type_="unique"
    )
