"""Temporary local-only UI bridge. Never deploy; I.06 owns the production API."""

from __future__ import annotations

import os
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.router import router as v1_router
from app.core.config import get_settings
from app.core.errors import RESOURCE_NOT_FOUND, ApiError
from app.db.session import get_session
from app.main import app as production_app
from app.main import lifespan, request_id_middleware
from app.models.batch import Batch
from app.models.client import Client
from app.models.enums import FindingStatus, InvoiceStatus, ProcessingAttemptStatus, Severity
from app.models.finding import InvoiceFinding
from app.models.invoice import Invoice, InvoicePage, ProcessingAttempt
from app.services.processing import derive_batch_status, is_retryable_error
from app.services.risk import FindingState, RiskInvoice, compute_vat_at_risk

# Separate ASGI app: importing this module must not mutate the regular API or tests.
app = FastAPI(
    title="Saqr local live rehearsal",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
for exception_type, handler in production_app.exception_handlers.items():
    app.add_exception_handler(exception_type, handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.middleware("http")(request_id_middleware)
app.include_router(v1_router, prefix="/api/v1")

router = APIRouter(prefix="/api/v1", tags=["local-live-demo"])
DB = Annotated[Session, Depends(get_session)]
LOOPBACK = frozenset({"127.0.0.1", "::1"})
LOCAL_ORIGINS = frozenset({"http://localhost:3000", "http://127.0.0.1:3000"})
LOCAL_HOSTS = frozenset({"localhost:8000", "127.0.0.1:8000", "[::1]:8000"})
ALIASES = {
    "totals.subtotal_fils": "subtotal_fils",
    "totals.total_vat_fils": "total_vat_fils",
    "totals.grand_total_fils": "grand_total_fils",
}


def local_access(host: str, origin: str | None, peer: str | None) -> bool:
    return (
        os.environ.get("SAQR_LOCAL_LIVE_DEMO") == "1"
        and get_settings().app_env == "development"
        and peer in LOOPBACK
        and host in LOCAL_HOSTS
        and (origin is None or origin in LOCAL_ORIGINS)
    )


@app.middleware("http")
async def restrict_local_demo(request: Request, call_next):  # type: ignore[no-untyped-def]
    peer = request.client.host if request.client else None
    if not local_access(request.headers.get("host", ""), request.headers.get("origin"), peer):
        return JSONResponse({"error": {"code": "LOCAL_DEMO_ONLY"}}, status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


class ClientInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    display_name: str = Field(min_length=1, max_length=200)
    contact_name: str | None = Field(default=None, max_length=200)
    contact_whatsapp: str | None = Field(default=None, max_length=40)
    contact_email: str | None = Field(default=None, max_length=254)


class BatchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    client_id: UUID


def client_payload(client: Client) -> dict[str, object]:
    return {
        "id": str(client.id), "display_name": client.display_name,
        "contact_name": client.contact_name, "contact_whatsapp": client.contact_whatsapp,
        "contact_email": client.contact_email,
    }


def missing() -> ApiError:
    return ApiError(RESOURCE_NOT_FOUND, "The requested resource was not found.", 404)


@router.get("/clients")
def list_clients(session: DB) -> list[dict[str, object]]:
    return [
        client_payload(row)
        for row in session.scalars(select(Client).order_by(Client.created_at.desc(), Client.id))
    ]


@router.post("/clients", status_code=201)
def create_client(data: ClientInput, session: DB) -> dict[str, object]:
    with session.begin():
        row = Client(**data.model_dump())
        session.add(row)
        session.flush()
        return client_payload(row)


@router.post("/batches", status_code=201)
def create_batch(data: BatchInput, session: DB) -> dict[str, str]:
    with session.begin():
        if session.get(Client, data.client_id) is None:
            raise missing()
        row = Batch(client_id=data.client_id)
        session.add(row)
        session.flush()
        return {"id": str(row.id)}


def current_attempt(session: Session, row: Invoice) -> ProcessingAttempt | None:
    if row.current_attempt_id is None:
        return None
    attempt = session.get(ProcessingAttempt, row.current_attempt_id)
    return attempt if attempt is not None and attempt.invoice_id == row.id else None


def current_success(row: Invoice, attempt: ProcessingAttempt | None) -> bool:
    return (
        attempt is not None and attempt.status is ProcessingAttemptStatus.SUCCEEDED
        and row.status in (InvoiceStatus.READY, InvoiceStatus.NEEDS_MANUAL_REVIEW)
        and isinstance(row.extracted_data_json, dict)
        and isinstance(row.extracted_data_json.get("processing"), dict)
        and row.extracted_data_json["processing"].get("attempt_id") == str(attempt.id)
    )


def projected_status(row: Invoice, success: bool) -> InvoiceStatus:
    if row.status is InvoiceStatus.READY and not success:
        return InvoiceStatus.NEEDS_MANUAL_REVIEW
    return row.status


def invoice_summary(row: Invoice, attempt: ProcessingAttempt | None) -> dict[str, object]:
    success = current_success(row, attempt)
    return {
        "id": str(row.id),
        "invoice_number": row.invoice_number if success else None,
        "status": projected_status(row, success),
        "risk_level": row.risk_level if success and row.status is InvoiceStatus.READY else None,
        "input_vat_fils": row.input_vat_fils if success else None,
        "retryable": bool(
            row.status is InvoiceStatus.FAILED and attempt is not None
            and attempt.status is ProcessingAttemptStatus.FAILED
            and is_retryable_error(attempt.error_code)
        ),
    }


@router.get("/batches/{batch_id}")
def get_batch(batch_id: UUID, session: DB) -> dict[str, object]:
    with session.begin():
        # Worker commits results and rollup together under the batch lock.
        batch = session.scalar(select(Batch).where(Batch.id == batch_id).with_for_update())
        if batch is None:
            raise missing()
        rows = list(session.scalars(
            select(Invoice).where(Invoice.batch_id == batch_id, Invoice.deleted_at.is_(None))
            .order_by(Invoice.created_at, Invoice.id)
        ))
        summaries = [invoice_summary(row, current_attempt(session, row)) for row in rows]
        states = [InvoiceStatus(str(summary["status"])) for summary in summaries]
        # Reuse the server's risk function, masking superseded/non-READY results.
        rollup = compute_vat_at_risk(
            RiskInvoice(
                status=str(summary["status"]),
                input_vat_fils=(
                    row.input_vat_fils if summary["input_vat_fils"] is not None else None
                ),
                findings=(FindingState(str(summary["risk_level"]), "OPEN"),)
                if summary["risk_level"] is not None else (),
            )
            for row, summary in zip(rows, summaries, strict=True)
        )
        return {
            "id": str(batch.id), "client_id": str(batch.client_id),
            "status": derive_batch_status(states), "currency": batch.currency,
            "progress": {
                "total": len(rows), "ready": states.count(InvoiceStatus.READY),
                "manual_review": states.count(InvoiceStatus.NEEDS_MANUAL_REVIEW),
                "failed": states.count(InvoiceStatus.FAILED),
            },
            "vat_at_risk_fils": rollup.vat_at_risk_fils,
            "vat_at_risk_unquantified_invoice_count": rollup.unquantified_invoice_count,
            "invoices": summaries,
        }


def is_partial_verified(row: InvoiceFinding) -> bool:
    return (
        row.rule_id == "R2_VAT_ARITHMETIC"
        and row.evidence_json.get("partial_verified") is True
        and row.evidence_json.get("source_reliability_policy_version")
        == "r2-source-gate-v2-field-evidence"
        and bool(row.boxes_json)
    )


def finding_payload(row: InvoiceFinding) -> dict[str, object]:
    key = ALIASES.get(row.field_key, row.field_key)
    boxes = []
    for box in row.boxes_json:
        if isinstance(box, dict) and box.get("field_key") == key:
            boxes.append({k: v for k, v in box.items() if k != "confidence"})
    evidence = []
    for field, label in (
        ("extracted_fils", "Recorded amount"),
        ("recomputed_fils", "Expected amount"),
        ("difference_fils", "Difference"),
    ):
        amount = row.evidence_json.get(field)
        if type(amount) is int:
            sign = "-" if amount < 0 else ""
            whole, fraction = divmod(abs(amount), 100)
            evidence.append({"label": label, "value": f"AED {sign}{whole}.{fraction:02d}"})
    return {
        "partial_verified": is_partial_verified(row),
        "id": str(row.id), "rule_id": row.rule_id, "field_key": key,
        "severity": row.severity, "status": row.status, "message": row.message,
        "boxes": boxes, "evidence": evidence,
        "source_ref": row.source_ref, "ruleset_version": row.ruleset_version,
    }


def narration(rows: list[InvoiceFinding]) -> dict[str, object] | None:
    active = [row for row in rows if row.status is FindingStatus.OPEN]
    if not active:
        return None
    # Prefer the verified VAT total finding with geometry for this rehearsal.
    target = min(active, key=lambda row: (
        not (row.field_key == "totals.total_vat_fils" and bool(row.boxes_json)),
        row.severity is not Severity.HIGH, not bool(row.boxes_json), str(row.id),
    ))
    # Exact persisted rule message; no model-generated or unsupported claim.
    return {
        "mood": "alarmed" if target.severity is Severity.HIGH else "suspicious",
        "line": target.message, "line_verified": True,
    }


@router.get("/invoices/{invoice_id}")
def get_invoice(invoice_id: UUID, session: DB) -> dict[str, object]:
    with session.begin():
        row = session.scalar(select(Invoice).where(
            Invoice.id == invoice_id, Invoice.deleted_at.is_(None)
        ).with_for_update())
        if row is None:
            raise missing()
        attempt = current_attempt(session, row)
        success = current_success(row, attempt)
        stored = row.extracted_data_json or {}
        candidate = stored.get("candidate") if success else None
        processing = stored.get("processing") if success else None
        findings = list(session.scalars(
            select(InvoiceFinding).where(InvoiceFinding.invoice_id == row.id)
            .order_by(InvoiceFinding.created_at, InvoiceFinding.id)
        )) if success else []
        if row.status is not InvoiceStatus.READY:
            findings = [finding for finding in findings if is_partial_verified(finding)]
        pages = list(session.scalars(
            select(InvoicePage).where(InvoicePage.invoice_id == row.id)
            .order_by(InvoicePage.page_index)
        ))
        issues = processing.get("reliability_issues", []) if isinstance(processing, dict) else []
        return {
            "id": str(row.id), "batch_id": str(row.batch_id),
            "status": projected_status(row, success),
            "invoice_number": row.invoice_number if success else None,
            "extraction": candidate if isinstance(candidate, dict) else None,
            "findings": [finding_payload(finding) for finding in findings],
            "saqr": narration(findings),
            "reliability_issues": issues,
            "processing_error": attempt.error_code if attempt and row.status is InvoiceStatus.FAILED
            else None,
            "pages": [
                {"page_index": p.page_index, "width_px": p.width_px, "height_px": p.height_px,
                 "mime_type": p.mime_type}
                for p in pages
            ],
        }


app.include_router(router)
