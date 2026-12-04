"""Batch-scoped invoice upload endpoints."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.errors import BATCH_LIMIT_REACHED, INTERNAL_ERROR, ApiError
from app.db.session import get_session
from app.models.enums import BatchStatus, InvoiceStatus
from app.models.invoice import Invoice, InvoicePage
from app.schemas.uploads import InvoiceUploadReceipt, UploadedInvoice
from app.services.batch_capacity import lock_batch_for_invoice_addition
from app.services.private_storage import PrivateFileStorage
from app.services.upload_files import PreparedInvoiceUpload, prepare_invoice_upload

# Keep temporary multipart spooling bounded before application-level per-file validation.
# A request may contain several small files, but its aggregate body is capped at one
# configured file limit plus bounded overhead. Larger batches are split across requests.
_UPLOAD_SETTINGS = get_settings()
_MULTIPART_OVERHEAD_PER_PART_BYTES = 64 * 1024
_MAX_INVOICE_UPLOAD_BODY_BYTES = (
    _UPLOAD_SETTINGS.max_upload_bytes
    + (_UPLOAD_SETTINGS.max_batch_invoices + 1) * _MULTIPART_OVERHEAD_PER_PART_BYTES
)

router = APIRouter(tags=["batches"])


@router.post(
    "/{batch_id}/invoices",
    response_model=InvoiceUploadReceipt,
    status_code=status.HTTP_202_ACCEPTED,
    max_body_size=_MAX_INVOICE_UPLOAD_BODY_BYTES,
    form_limits={
        # Permit one over-cap request through parsing so the handler can return the
        # domain-specific BATCH_LIMIT_REACHED response; larger forms are rejected here.
        "max_files": _UPLOAD_SETTINGS.max_batch_invoices + 1,
        "max_fields": 0,
        "max_part_size": 1024,
    },
)
async def upload_invoices(
    batch_id: uuid.UUID,
    files: Annotated[list[UploadFile], File(description="One invoice per file")],
    session: Annotated[Session, Depends(get_session)],
) -> InvoiceUploadReceipt:
    """Validate and privately store invoice pages, enforcing the batch cap atomically."""
    settings = get_settings()
    if not files:
        raise ApiError("REQUEST_VALIDATION_FAILED", "At least one invoice file is required.", 422)
    if len(files) > settings.max_batch_invoices:
        raise ApiError(
            BATCH_LIMIT_REACHED,
            f"A batch cannot contain more than {settings.max_batch_invoices} invoices.",
            409,
        )

    storage = PrivateFileStorage(settings.upload_dir)
    prepared: list[PreparedInvoiceUpload] = []
    promoted_keys: list[str] = []
    try:
        # Read/validate/convert before acquiring the Batch row lock; no file processing is
        # performed while a PostgreSQL transaction is held.
        for upload in files:
            prepared.append(
                await prepare_invoice_upload(
                    upload,
                    storage,
                    max_bytes=settings.max_upload_bytes,
                    max_pages=settings.max_upload_pages,
                )
            )

        response_items: list[UploadedInvoice] = []

        def persist_uploads() -> None:
            with session.begin():
                batch = lock_batch_for_invoice_addition(session, batch_id, len(prepared))

                for item in prepared:
                    invoice = Invoice(
                        batch_id=batch_id,
                        original_filename=item.filename,
                        mime_type=item.mime_type,
                        size_bytes=item.size_bytes,
                        status=InvoiceStatus.UPLOADED,
                    )
                    session.add(invoice)
                    session.flush()
                    response_items.append(
                        UploadedInvoice(id=invoice.id, status=invoice.status)
                    )

                    for page in item.pages:
                        storage.promote(page.staged_path, page.file_key)
                        promoted_keys.append(page.file_key)
                        session.add(
                            InvoicePage(
                                invoice_id=invoice.id,
                                page_index=page.page_index,
                                width_px=page.width_px,
                                height_px=page.height_px,
                                file_key=page.file_key,
                                mime_type=page.mime_type,
                            )
                        )

                batch.status = BatchStatus.PROCESSING
                session.flush()

        # SQLAlchemy's synchronous Session must not block the ASGI event loop.
        await run_in_threadpool(persist_uploads)

        return InvoiceUploadReceipt(
            batch_id=batch_id,
            accepted=len(response_items),
            invoices=response_items,
        )
    except ApiError:
        for key in promoted_keys:
            storage.remove_key(key)
        raise
    except Exception as exc:
        for key in promoted_keys:
            storage.remove_key(key)
        raise ApiError(
            INTERNAL_ERROR,
            "The upload could not be stored. Please retry the operation.",
            500,
        ) from exc
    finally:
        for item in prepared:
            for page in item.pages:
                storage.remove_stage(page.staged_path)
        for upload in files:
            await upload.close()
