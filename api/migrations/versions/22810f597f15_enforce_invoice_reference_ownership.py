"""Preserve the previously applied no-op revision.

Revision ID: 22810f597f15
Revises: bbc5da144067
Create Date: 2026-12-04 13:07:31.607128
"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "22810f597f15"
down_revision: str | Sequence[str] | None = "bbc5da144067"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Keep the already-applied revision in the Alembic history."""
    pass


def downgrade() -> None:
    """Keep the already-applied revision in the Alembic history."""
    pass
