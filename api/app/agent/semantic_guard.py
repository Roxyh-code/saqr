"""Rule-bound deterministic recommendations. Never approve arbitrary model prose."""

from dataclasses import dataclass
from typing import Literal

from app.agent.number_guard import check_numbers
from app.schemas.agent import Action, Decision, Fact, FindingContext, RuleId, safe_id

ReportTreatment = Literal["supplier_note", "duplicate_summary", "exclude"]
GUARD_VERSION = "role-guard-v1"


@dataclass(frozen=True, slots=True)
class CheckedRecommendation:
    verified: bool
    action: Action
    template_id: str
    fact_ids: tuple[str, ...]
    en: str
    ar: str
    report_treatment: ReportTreatment
    guard_version: str = GUARD_VERSION


def manual_review() -> CheckedRecommendation:
    return CheckedRecommendation(
        False, "MANUAL_REVIEW", "manual_review", (),
        "Review this finding and its invoice evidence before taking action.",
        "راجع هذه الملاحظة وأدلة الفاتورة قبل اتخاذ أي إجراء.",
        "exclude",
    )


@dataclass(frozen=True, slots=True)
class Template:
    rule: RuleId
    action: Action
    roles: tuple[str, ...]
    treatment: ReportTreatment


TEMPLATES: dict[str, Template] = {
    "vat_mismatch": Template(
        "R2_VAT_ARITHMETIC", "REQUEST_CORRECTED_INVOICE",
        ("stated_vat", "expected_vat"), "supplier_note",
    ),
    "supplier_trn_needs_review": Template(
        "R1_REQUIRED_DETAILS", "REQUEST_CORRECTED_INVOICE",
        ("supplier_trn_status",), "supplier_note",
    ),
    "buyer_trn_needs_review": Template(
        "R1_REQUIRED_DETAILS", "REQUEST_CORRECTED_INVOICE",
        ("buyer_trn_status",), "supplier_note",
    ),
    "required_detail_missing": Template(
        "R1_REQUIRED_DETAILS", "REQUEST_CORRECTED_INVOICE",
        ("missing_field",), "supplier_note",
    ),
    "verify_supplier_details": Template(
        "R1_REQUIRED_DETAILS", "VERIFY_SUPPLIER_DETAILS",
        ("supplier_trn_status",), "exclude",
    ),
    "missing_record": Template(
        "R3_CHECK_RECORD", "REQUEST_MISSING_RECORD",
        ("check_record_attached", "purchase_threshold_met"), "supplier_note",
    ),
    "possible_duplicate": Template(
        "R4_POSSIBLE_DUPLICATE", "REVIEW_POSSIBLE_DUPLICATE",
        ("possible_duplicate", "candidate_invoice_ref"), "duplicate_summary",
    ),
}

# Only fixed localized field labels, never arbitrary provider or document text.
_FIELDS: dict[str, tuple[str, str]] = {
    "invoice_number": ("invoice number", "رقم الفاتورة"),
    "invoice_date": ("invoice date", "تاريخ الفاتورة"),
    "supplier.name": ("supplier name", "اسم المورد"),
    "supplier.address": ("supplier address", "عنوان المورد"),
    "buyer.name": ("buyer name", "اسم المشتري"),
    "buyer.address": ("buyer address", "عنوان المشتري"),
    "totals.total_vat_fils": ("VAT total", "إجمالي ضريبة القيمة المضافة"),
    "totals.grand_total_fils": ("grand total", "الإجمالي الكلي"),
}


def template_catalog(rule: RuleId) -> list[dict[str, object]]:
    return [
        {"template_id": key, "action": spec.action, "required_roles": list(spec.roles)}
        for key, spec in TEMPLATES.items() if spec.rule == rule
    ]


def _amount(fils: int) -> str:
    return f"{fils // 100:,}.{fils % 100:02d}"


def _render(
    template: str, values: dict[str, str | int | bool], context: FindingContext,
) -> tuple[str, str, tuple[str, ...]] | None:
    if template == "vat_mismatch":
        stated, expected = values["stated_vat"], values["expected_vat"]
        if (
            type(stated) is not int or type(expected) is not int
            or min(stated, expected) < 0 or stated == expected
        ):
            return None
        a, b = _amount(stated), _amount(expected)
        return (
            f"The invoice states AED {a} in VAT; the configured check calculated AED {b}. "
            "Request a corrected invoice.",
            f"تذكر الفاتورة ضريبة قيمة مضافة قدرها {a} درهم، "
            f"بينما حسب الفحص المعتمد في النظام {b} درهم. اطلب فاتورة مصححة.",
            (a, b),
        )
    if template in ("supplier_trn_needs_review", "buyer_trn_needs_review"):
        supplier = template == "supplier_trn_needs_review"
        role = "supplier_trn_status" if supplier else "buyer_trn_status"
        if values[role] != "missing":
            return None
        party_en = "supplier" if supplier else "buyer"
        party_ar = "المورد" if supplier else "المشتري"
        return (
            f"The configured check found the {party_en}'s tax registration number missing. "
            "Request a corrected invoice.",
            f"وجد الفحص المهيأ في النظام أن الرقم الضريبي لـ{party_ar} مفقود. "
            "اطلب فاتورة مصححة.",
            (),
        )
    if template == "required_detail_missing":
        key = values["missing_field"]
        if not isinstance(key, str) or key not in _FIELDS:
            return None
        en, ar = _FIELDS[key]
        return (
            f"The configured check found the {en} missing. Request a corrected invoice.",
            f"وجد الفحص المهيأ في النظام أن {ar} مفقود. اطلب فاتورة مصححة.",
            (),
        )
    if template == "verify_supplier_details":
        if values["supplier_trn_status"] not in ("missing", "invalid", "uncertain"):
            return None
        return (
            "Verify the supplier's tax registration details before taking action.",
            "تحقق من بيانات التسجيل الضريبي للمورد قبل اتخاذ أي إجراء.",
            (),
        )
    if template == "missing_record":
        if (
            values["check_record_attached"] is not False
            or values["purchase_threshold_met"] is not True
        ):
            return None
        return (
            "The configured purchase check indicates a supporting record is missing. "
            "Request the record for review.",
            "يشير فحص المشتريات المهيأ في النظام إلى فقدان مستند داعم. اطلب المستند للمراجعة.",
            (),
        )
    if template == "possible_duplicate":
        ref = values["candidate_invoice_ref"]
        if (
            values["possible_duplicate"] is not True or not isinstance(ref, str)
            or not safe_id(ref) or ref == context.scope.invoice_id
        ):
            return None
        return (
            "A similar invoice was identified. Review the possible duplicate before including it.",
            "تم تحديد فاتورة مشابهة. راجع احتمال التكرار قبل إدراجها.",
            (),
        )
    return None


def validate_recommendation(
    context: FindingContext, decision: Decision | None, facts: tuple[Fact, ...],
) -> CheckedRecommendation:
    if decision is None or decision.kind != "recommendation" or decision.template_id is None:
        return manual_review()
    template = TEMPLATES.get(decision.template_id)
    if (
        template is None or template.rule != context.scope.rule_id
        or template.action != decision.action
        or len(decision.evidence) != len(template.roles)
        or {ref.role for ref in decision.evidence} != set(template.roles)
        or len({item.id for item in facts}) != len(facts)
        or any(item.scope != context.scope for item in facts)
    ):
        return manual_review()
    by_id = {item.id: item for item in facts}
    refs = {ref.role: ref.fact_id for ref in decision.evidence}
    original = {item.id: item for item in context.facts}
    values: dict[str, str | int | bool] = {}
    for role in template.roles:
        key = refs[role]
        item = by_id.get(key)
        # Only the authoritative original rule facts can establish eligibility.
        # Retrieved facts are useful for reasoning, but not for replacing a rule outcome.
        if (
            item is None or item != original.get(key) or item.source != "rule"
            or item.role != role
            or sum(fact.role == role for fact in context.facts) != 1
        ):
            return manual_review()
        values[role] = item.value
    rendered = _render(decision.template_id, values, context)
    if rendered is None:
        return manual_review()
    en, ar, expected = rendered
    if not check_numbers(en, expected) or not check_numbers(ar, expected):
        return manual_review()
    return CheckedRecommendation(
        True, template.action, decision.template_id,
        tuple(refs[role] for role in template.roles), en, ar, template.treatment,
    )
