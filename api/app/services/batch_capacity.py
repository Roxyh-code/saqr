"""Transaction-scoped batch capacity reservation shared by uploads and demo seeding."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import BATCH_LIMIT_REACHED, RESOURCE_NOT_FOUND, ApiError
from app.models.batch import Batch
from app.models.invoice import Invoice


def lock_batch_for_invoice_addition(
    session: Session, batch_id: uuid.UUID, incoming_count: int
) -> Batch:
    """Lock a batch and enforce its invoice cap inside the caller's active transaction.

    Callers must invoke this function inside `with session.begin()`. Keeping the row lock,
    count and subsequent invoice inserts in that same transaction prevents concurrent upload
    or demo-seed requests from exceeding the configured batch limit.
    """
    if incoming_count < 1:
        raise ValueError("incoming_count must be positive")

    batch = session.scalar(select(Batch).where(Batch.id == batch_id).with_for_update())
    if batch is None:
        raise ApiError(RESOURCE_NOT_FOUND, "The requested batch was not found.", 404)

    existing_count = (
        session.scalar(select(func.count(Invoice.id)).where(Invoice.batch_id == batch_id)) or 0
    )
    if existing_count + incoming_count > get_settings().max_batch_invoices:
        raise ApiError(
            BATCH_LIMIT_REACHED,
            "The batch invoice limit would be exceeded.",
            409,
        )

    return batch
