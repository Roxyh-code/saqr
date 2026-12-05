"""Provisional source-evidence gate, not tax validity or invoice lifecycle state."""

import math
from dataclasses import dataclass, replace
from time import monotonic
from typing import Literal

from app.integrations.llm_provider import ErrorCode, LLMError, VisionPage
from app.integrations.ocr_tesseract import OCRErrorCode, OCRPage, OCRReader
from app.schemas.extraction import InvoiceExtraction
from app.services.canonical_pages import PageLimits
from app.services.extraction import ExtractionResult, ExtractionService
from app.services.field_alignment import (
    FieldBox,
    FieldObservation,
    TableObservation,
    observe_fields,
    observe_line_table,
)
from app.services.vision_ocr import read_invoice

RELIABILITY_POLICY_VERSION = "r2-source-gate-v2-field-evidence"
_TOTAL_FIELDS = ("subtotal_fils", "total_vat_fils", "grand_total_fils")
RetryOutcome = Literal[
    "not_needed_or_unsupported", "budget_exhausted", "completed", "failed",
]


@dataclass(frozen=True, slots=True)
class ReliabilityBudget:
    timeout_seconds: float
    max_output_tokens_per_call: int
    max_total_output_tokens: int

    def __post_init__(self) -> None:
        if (
            isinstance(self.timeout_seconds, bool)
            or not math.isfinite(self.timeout_seconds) or self.timeout_seconds <= 0
            or type(self.max_output_tokens_per_call) is not int
            or self.max_output_tokens_per_call <= 0
            or type(self.max_total_output_tokens) is not int
            or self.max_total_output_tokens < self.max_output_tokens_per_call
        ):
            raise ValueError("Explicit finite reliability budget required")


@dataclass(frozen=True, slots=True)
class ReliabilityIssue:
    field_key: str
    reason: str


@dataclass(frozen=True, slots=True)
class ReliabilityAssessment:
    r2_ready: bool
    fields: tuple[FieldObservation, ...]
    table: TableObservation
    boxes: tuple[FieldBox, ...]
    issues: tuple[ReliabilityIssue, ...]
    retry_fields: tuple[str, ...]
    can_reread: bool
    policy_version: str = RELIABILITY_POLICY_VERSION
    # Separate comparison permissions; full readiness is intentionally unchanged.
    r2_verified_fields: tuple[str, ...] = ()


def assess_reliability(
    candidate: InvoiceExtraction,
    pages: tuple[OCRPage, ...],
    *,
    min_confidence: float,
) -> ReliabilityAssessment:
    fields = observe_fields(candidate, pages, min_confidence=min_confidence)
    by_key = {item.field_key: item for item in fields}
    table = observe_line_table(candidate, pages, min_confidence=min_confidence)
    issues: list[ReliabilityIssue] = []
    retry_fields: set[str] = set()
    correctable = False

    def issue(key: str, reason: str) -> None:
        issues.append(ReliabilityIssue(key, reason))
        retry_fields.add(key)

    if not pages or not any(page.words for page in pages):
        issue("line_items", "independent_ocr_unavailable")
    if candidate.currency != "AED":
        issue("currency", "unsupported_or_unknown_currency")
    else:
        for key, value in zip(
            _TOTAL_FIELDS,
            (candidate.subtotal_fils, candidate.total_vat_fils, candidate.grand_total_fils),
            strict=True,
        ):
            observed = by_key[key]
            if value is not None and value < 0:
                issue(key, "negative_amount_requires_review")
            elif observed.status != "corroborated":
                issue(key, observed.status)
                correctable |= observed.can_reread
        if not by_key["grand_total_fils"].explicit_aed:
            issue("currency", "explicit_aed_not_corroborated")
    if table.status != "corroborated":
        issue("line_items", table.status)
        correctable |= table.can_reread
    if candidate.extraction_warnings:
        issue("extraction_warnings", "unresolved_model_warning")

    # Individual comparisons need a complete corroborated line table and the target
    # amount, with explicit currency evidence on that amount or on the confirmed grand
    # total on the same canonical page. Never infer a VAT rate or source absence.
    verified: list[str] = []
    if (
        candidate.currency == "AED" and table.status == "corroborated"
        and not candidate.extraction_warnings
        and not any(item.reason == "negative_amount_requires_review" for item in issues)
    ):
        grand = by_key["grand_total_fils"]
        for key in _TOTAL_FIELDS:
            observation = by_key[key]
            if observation.status != "corroborated" or observation.box is None:
                continue
            # A conflicting subtotal/VAT makes the compound grand-total claim
            # unsafe; a separately corroborated VAT comparison remains independent.
            if key == "grand_total_fils" and any(
                by_key[k].status in ("conflict", "ambiguous", "low_confidence")
                for k in ("subtotal_fils", "total_vat_fils")
            ):
                continue
            if observation.explicit_aed or (
                grand.status == "corroborated" and grand.explicit_aed
                and grand.box is not None and grand.box.page == observation.box.page
            ):
                verified.append(key)

    # A matched amount is not a business finding. No confirmed-absence semantics.
    return ReliabilityAssessment(
        r2_ready=not issues,
        r2_verified_fields=tuple(verified),
        fields=fields,
        table=table,
        boxes=tuple(item.box for item in fields if item.box is not None),
        issues=tuple(issues),
        retry_fields=tuple(sorted(retry_fields)),
        can_reread=bool(pages) and candidate.currency == "AED" and correctable,
    )


@dataclass(frozen=True, slots=True)
class ReliableExtractionResult:
    first_extraction: ExtractionResult
    first_assessment: ReliabilityAssessment
    extraction: ExtractionResult
    assessment: ReliabilityAssessment
    ocr_error: OCRErrorCode | None
    admitted_calls: int
    reserved_output_tokens: int
    retry_outcome: RetryOutcome
    retry_error: ErrorCode | None = None


def _expired(assessment: ReliabilityAssessment) -> ReliabilityAssessment:
    return replace(
        assessment, r2_ready=False, can_reread=False, r2_verified_fields=(),
        issues=(*assessment.issues, ReliabilityIssue("stage", "deadline_exhausted")),
    )


async def read_reliably(
    extraction: ExtractionService,
    ocr: OCRReader,
    pages: tuple[VisionPage, ...],
    *,
    limits: PageLimits,
    budget: ReliabilityBudget,
    min_confidence: float,
) -> ReliableExtractionResult:
    """At most two admissions, one OCR pass, one deadline. First failure propagates."""
    seconds = budget.timeout_seconds
    shared = extraction.shared_remaining_seconds
    if shared is not None:
        seconds = min(seconds, shared)
    if seconds <= 0:
        raise LLMError("EXECUTION_BUDGET_EXHAUSTED")
    deadline = monotonic() + seconds
    per_call = budget.max_output_tokens_per_call
    first = await read_invoice(
        extraction, ocr, pages, limits=limits,
        timeout_seconds=seconds, max_output_tokens=per_call,
        min_confidence=min_confidence,
    )
    assessment = assess_reliability(
        first.extraction.candidate, first.ocr_pages, min_confidence=min_confidence,
    )

    def initial(
        outcome: RetryOutcome, *, calls: int = 1, error: ErrorCode | None = None,
        final: ReliabilityAssessment | None = None,
    ) -> ReliableExtractionResult:
        return ReliableExtractionResult(
            first.extraction, assessment, first.extraction, final or assessment,
            first.ocr_error, calls, calls * per_call, outcome, error,
        )

    if monotonic() >= deadline:
        return initial("budget_exhausted", final=_expired(assessment))
    if assessment.r2_ready or not assessment.can_reread or first.ocr_error is not None:
        return initial("not_needed_or_unsupported")
    if 2 * per_call > budget.max_total_output_tokens:
        return initial("budget_exhausted")
    remaining = deadline - monotonic()
    if remaining <= 0:
        return initial("budget_exhausted", final=_expired(assessment))

    # Reserve the complete allowance before admitting the second request.
    # Only controlled field keys are sent; no previous model text or OCR is embedded.
    try:
        second = await extraction.extract(
            pages, timeout_seconds=remaining, max_output_tokens=per_call,
            retry_fields=assessment.retry_fields,
        )
    except LLMError as exc:
        if exc.code == "EXECUTION_BUDGET_EXHAUSTED":
            # A refusal before shared admission must not consume a second stage call.
            # A measured provider overrun does consume the admitted call.
            return initial(
                "budget_exhausted", calls=1 if exc.admitted is False else 2, error=exc.code,
            )
        return initial("failed", calls=2, error=exc.code)
    final = assess_reliability(
        second.candidate, first.ocr_pages, min_confidence=min_confidence,
    )
    if monotonic() >= deadline:
        final = _expired(final)
    return ReliableExtractionResult(
        first.extraction, assessment, second, final, first.ocr_error,
        2, 2 * per_call, "completed",
    )
