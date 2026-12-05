"""R2_VAT_ARITHMETIC — compare extracted and recomputed invoice totals."""

from __future__ import annotations

from typing import Any

from app.rules.ruleset import Ruleset
from app.rules.types import R2, FindingCandidate, InvoiceFacts, R2Readiness, RuleResult
from app.services.arithmetic import recompute_invoice, validate_money_fils, within_tolerance


def evaluate_vat_arithmetic(
    facts: InvoiceFacts, ruleset: Ruleset, *, readiness: R2Readiness
) -> RuleResult:
    cfg = ruleset.vat_arithmetic

    if not cfg.enabled:
        return RuleResult(R2, "DISABLED", reason="rule_disabled")

    # The rule consumes A.03's decision; it does not repeat OCR/source-evidence checks.
    ready = getattr(readiness, "r2_ready", None)
    policy_version = getattr(readiness, "policy_version", None)
    if type(ready) is not bool or not isinstance(policy_version, str) or not policy_version:
        return RuleResult(R2, "NOT_EVALUABLE", reason="source_evidence_gate_unavailable")
    if not ready:
        return _evaluate_partial(facts, ruleset, readiness, policy_version)

    missing_fields = [
        field_key
        for field_key, value in (
            ("totals.subtotal_fils", facts.subtotal_fils),
            ("totals.total_vat_fils", facts.total_vat_fils),
            ("totals.grand_total_fils", facts.grand_total_fils),
        )
        if value is None
    ]

    if missing_fields:
        return RuleResult(
            R2,
            "NOT_EVALUABLE",
            facts={"missing_fields": missing_fields},
            reason="extracted_invoice_totals_incomplete",
        )

    # The missing-value check above guarantees these are integers.
    assert facts.subtotal_fils is not None
    assert facts.total_vat_fils is not None
    assert facts.grand_total_fils is not None

    try:
        for field_key, value in (
            ("totals.subtotal_fils", facts.subtotal_fils),
            ("totals.total_vat_fils", facts.total_vat_fils),
            ("totals.grand_total_fils", facts.grand_total_fils),
        ):
            validate_money_fils(value, field_key)
        recomputation = recompute_invoice(facts.line_items)
    except ValueError:
        return RuleResult(
            R2,
            "NOT_EVALUABLE",
            facts={"source_reliability_policy_version": policy_version},
            reason="invalid_arithmetic_input",
        )

    if not recomputation.complete:
        return RuleResult(
            R2,
            "NOT_EVALUABLE",
            reason="line_items_not_recomputable",
        )

    if recomputation.subtotal_fils is None or recomputation.vat_total_fils is None:
        return RuleResult(
            R2,
            "NOT_EVALUABLE",
            reason="recomputed_totals_incomplete",
        )

    extracted_subtotal = facts.subtotal_fils
    extracted_vat = facts.total_vat_fils
    extracted_grand_total = facts.grand_total_fils

    recomputed_subtotal = recomputation.subtotal_fils
    recomputed_vat = recomputation.vat_total_fils
    expected_grand_total = recomputed_subtotal + recomputed_vat

    differences = {
        "subtotal_fils": extracted_subtotal - recomputed_subtotal,
        "total_vat_fils": extracted_vat - recomputed_vat,
        "grand_total_fils": extracted_grand_total - expected_grand_total,
    }

    computed: dict[str, Any] = {
        "source_reliability_policy_version": policy_version,
        "extracted_totals_fils": {
            "subtotal_fils": extracted_subtotal,
            "total_vat_fils": extracted_vat,
            "grand_total_fils": extracted_grand_total,
        },
        "recomputed_totals_fils": {
            "subtotal_fils": recomputed_subtotal,
            "total_vat_fils": recomputed_vat,
            "grand_total_fils": expected_grand_total,
        },
        "differences_fils": differences,
        "tolerance_fils": cfg.tolerance_fils,
        # Backwards-compatible evidence keys.
        "extracted_total_vat_fils": extracted_vat,
        "recomputed_total_vat_fils": recomputed_vat,
        "difference_fils": differences["total_vat_fils"],
        "extracted_subtotal_fils": extracted_subtotal,
        "recomputed_subtotal_fils": recomputed_subtotal,
        "extracted_grand_total_fils": extracted_grand_total,
        "expected_grand_total_fils": expected_grand_total,
        "lines": [
            {
                "index": line.index,
                "taxable_fils": line.taxable_fils,
                "vat_fils": line.vat_fils,
                "taxable_source": line.taxable_source,
            }
            for line in recomputation.lines
        ],
    }

    comparisons = (
        (
            "totals.subtotal_fils",
            extracted_subtotal,
            recomputed_subtotal,
            "r2.subtotal_mismatch",
            "The subtotal does not match the recomputed line taxable amounts.",
        ),
        (
            "totals.total_vat_fils",
            extracted_vat,
            recomputed_vat,
            "r2.vat_total_mismatch",
            "The VAT total does not match the VAT recomputed from the line items.",
        ),
        (
            "totals.grand_total_fils",
            extracted_grand_total,
            expected_grand_total,
            "r2.grand_total_mismatch",
            "The grand total does not match the recomputed subtotal plus VAT.",
        ),
    )

    findings: list[FindingCandidate] = []

    for field_key, extracted, recomputed, template_id, message in comparisons:
        if within_tolerance(extracted, recomputed, cfg.tolerance_fils):
            continue

        difference = extracted - recomputed

        findings.append(
            FindingCandidate(
                rule_id=R2,
                severity=ruleset.severity_map["vat_total_mismatch"],
                field_key=field_key,
                message=message,
                message_template_id=template_id,
                evidence={
                    **computed,
                    "mismatch_field": field_key,
                    "extracted_fils": extracted,
                    "recomputed_fils": recomputed,
                    "difference_fils": difference,
                },
                source_ref=cfg.source_ref,
                ruleset_version=ruleset.version,
            )
        )

    result_facts = {
        **computed,
        "mismatch_fields": [finding.field_key for finding in findings],
    }

    if not findings:
        return RuleResult(R2, "PASS", facts=result_facts)

    return RuleResult(
        R2,
        "FINDING",
        findings=tuple(findings),
        facts=result_facts,
    )



def _evaluate_partial(
    facts: InvoiceFacts, ruleset: Ruleset, readiness: R2Readiness, policy_version: str
) -> RuleResult:
    """Check only individually admitted comparisons; never return invoice clearance."""
    fields = getattr(readiness, "r2_verified_fields", ())
    if not isinstance(fields, tuple) or not fields:
        return RuleResult(R2, "NOT_EVALUABLE", reason="source_evidence_unreliable")
    try:
        recomputed = recompute_invoice(facts.line_items)
    except ValueError:
        return RuleResult(R2, "NOT_EVALUABLE", reason="invalid_arithmetic_input")
    if (
        not recomputed.complete
        or recomputed.subtotal_fils is None
        or recomputed.vat_total_fils is None
    ):
        return RuleResult(R2, "NOT_EVALUABLE", reason="line_items_not_recomputable")
    subtotal, vat = recomputed.subtotal_fils, recomputed.vat_total_fils
    comparisons = (
        ("subtotal_fils", facts.subtotal_fils, subtotal, "r2.subtotal_mismatch",
         "The subtotal does not match the recomputed line taxable amounts."),
        ("total_vat_fils", facts.total_vat_fils, vat, "r2.vat_total_mismatch",
         "The VAT total does not match the VAT recomputed from the line items."),
        ("grand_total_fils", facts.grand_total_fils, subtotal + vat, "r2.grand_total_mismatch",
         "The grand total does not match the recomputed subtotal plus VAT."),
    )
    cfg = ruleset.vat_arithmetic
    findings = []
    for key, recorded, expected, template, message in comparisons:
        if key not in fields or recorded is None:
            continue
        try:
            if within_tolerance(recorded, expected, cfg.tolerance_fils):
                continue
        except ValueError:
            continue
        findings.append(FindingCandidate(
            rule_id=R2, severity=ruleset.severity_map["vat_total_mismatch"],
            field_key="totals." + key, message=message, message_template_id=template,
            evidence={
                "partial_verified": True,
                "source_reliability_policy_version": policy_version,
                "mismatch_field": "totals." + key,
                "extracted_fils": recorded, "recomputed_fils": expected,
                "difference_fils": recorded - expected, "tolerance_fils": cfg.tolerance_fils,
            },
            source_ref=cfg.source_ref, ruleset_version=ruleset.version,
        ))
    return RuleResult(
        R2, "FINDING" if findings else "NOT_EVALUABLE", tuple(findings),
        reason="partial_source_evidence" if findings else "source_evidence_unreliable",
    )
