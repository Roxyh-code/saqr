"""DTOs for private invoice-page and supporting-record uploads."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import InvoiceStatus


class UploadedInvoice(BaseModel):
    id: uuid.UUID
    status: InvoiceStatus


class InvoiceUploadReceipt(BaseModel):
    batch_id: uuid.UUID
    accepted: int = Field(ge=0)
    invoices: list[UploadedInvoice]


class CheckRecordReceipt(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID
    filename: str
    mime_type: str
    page_count: int | None
    document_kind: str
    review_status: str
    created_at: datetime
