"""Explicit status/type enums (contract 26, section 7). Values equal member names."""

from enum import StrEnum


class BatchStatus(StrEnum):
    CREATED = "CREATED"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    COMPLETED_WITH_REVIEW = "COMPLETED_WITH_REVIEW"
    FAILED = "FAILED"


class InvoiceStatus(StrEnum):
    UPLOADED = "UPLOADED"
    EXTRACTING = "EXTRACTING"
    VALIDATING = "VALIDATING"
    CHECKING_RULES = "CHECKING_RULES"
    INVESTIGATING = "INVESTIGATING"
    READY = "READY"
    NEEDS_MANUAL_REVIEW = "NEEDS_MANUAL_REVIEW"
    FAILED = "FAILED"


class Severity(StrEnum):
    """Used for finding severity and invoice risk_level. Never LOW/CLEAR."""

    HIGH = "HIGH"
    MEDIUM = "MEDIUM"


class FindingStatus(StrEnum):
    OPEN = "OPEN"
    ACCEPTED = "ACCEPTED"


class AgentRunStatus(StrEnum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    SUCCEEDED = "SUCCEEDED"
    FALLBACK = "FALLBACK"
    FAILED = "FAILED"


class ProcessingAttemptStatus(StrEnum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    SUCCEEDED = "SUCCEEDED"
    FAILED = "FAILED"
    SUPERSEDED = "SUPERSEDED"


class ReportStatus(StrEnum):
    """Local user actions only. There is deliberately no SENT status."""

    DRAFT = "DRAFT"
    OPENED = "OPENED"
    COPIED = "COPIED"


class ReportEventType(StrEnum):
    OPENED = "OPENED"
    COPIED = "COPIED"


class ReportLanguage(StrEnum):
    EN = "EN"
    AR = "AR"


class IdempotencyStatus(StrEnum):
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
