"""Import every model so Base.metadata is complete (Alembic autogenerate relies on this)."""

from app.models.agent_run import AgentRun, AgentToolCall
from app.models.batch import Batch
from app.models.client import Client
from app.models.finding import FindingAuditEvent, InvoiceFinding
from app.models.idempotency import IdempotencyRecord
from app.models.invoice import CheckRecord, Invoice, InvoicePage, ProcessingAttempt
from app.models.report import ClientReport, ReportStatusEvent, SupplierNote

__all__ = [
    "AgentRun",
    "AgentToolCall",
    "Batch",
    "CheckRecord",
    "Client",
    "ClientReport",
    "FindingAuditEvent",
    "IdempotencyRecord",
    "Invoice",
    "InvoiceFinding",
    "InvoicePage",
    "ProcessingAttempt",
    "ReportStatusEvent",
    "SupplierNote",
]
