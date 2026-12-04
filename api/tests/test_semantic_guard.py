import asyncio

import pytest

from app.agent.investigator import InvestigatorBudget, investigate_checked, recover_interrupted
from app.agent.number_guard import check_numbers
from app.agent.semantic_guard import validate_recommendation
from app.agent.state import RunSnapshot
from app.integrations.execution_budget import ExecutionBudget, ExecutionLimits
from app.integrations.llm_provider import LLMAdapter, LLMReply, LLMRequest, TokenUsage
from app.schemas.agent import Decision, Fact, FindingContext, FindingScope

SCOPE = FindingScope(
    client_id="client-a", batch_id="batch-a", invoice_id="invoice-a",
    finding_id="finding-a", rule_id="R2_VAT_ARITHMETIC", ruleset_version="demo-v1",
)


def fact(
    role: str, value: int | str | bool, *, scope: FindingScope = SCOPE,
    source: str = "rule", key: str | None = None,
) -> Fact:
    return Fact.model_validate({
        "id": key or role, "role": role, "value": value, "source": source, "scope": scope,
    })


def context() -> FindingContext:
    return FindingContext(scope=SCOPE, facts=(
        fact("stated_vat", 24000), fact("expected_vat", 25000),
    ))


def decision(
    *, action: str = "REQUEST_CORRECTED_INVOICE", template: str = "vat_mismatch",
    refs: dict[str, str] | None = None,
) -> Decision:
    selected = refs if refs is not None else {
        "stated_vat": "stated_vat", "expected_vat": "expected_vat",
    }
    return Decision.model_validate({
        "kind": "recommendation", "tool": None, "action": action, "template_id": template,
        "evidence": [
            {"role": role, "fact_id": key}
            for role, key in selected.items()
        ],
    })


def test_r2_render_preserves_roles_and_integer_fils_in_both_languages() -> None:
    ctx = context()
    result = validate_recommendation(ctx, decision(), ctx.facts)
    assert result.verified
    assert result.action == "REQUEST_CORRECTED_INVOICE"
    assert result.fact_ids == ("stated_vat", "expected_vat")
    assert "240.00" in result.en and "250.00" in result.en
    assert result.en.index("240.00") < result.en.index("250.00")
    assert result.ar.index("240.00") < result.ar.index("250.00")
    assert check_numbers(result.en, ("240.00", "250.00"))
    assert check_numbers(result.ar, ("240.00", "250.00"))


@pytest.mark.parametrize("mode", [
    "swap", "foreign", "tool", "same_value", "wrong_type", "negative", "wrong_rule",
    "wrong_action", "unknown_template", "incomplete", "unknown_ref", "ambiguous",
])
def test_unverified_recommendations_fail_closed(mode: str) -> None:
    ctx = context()
    draft = decision()
    evidence = ctx.facts
    if mode == "swap":
        draft = decision(refs={"stated_vat": "expected_vat", "expected_vat": "stated_vat"})
    elif mode == "foreign":
        foreign = SCOPE.model_copy(update={"client_id": "client-b"})
        evidence = (ctx.facts[0], fact("expected_vat", 25000, scope=foreign))
    elif mode == "tool":
        evidence = (ctx.facts[0], fact("expected_vat", 25000, source="vat_calculator"))
    elif mode in ("same_value", "wrong_type", "negative"):
        value = {"same_value": 24000, "wrong_type": True, "negative": -1}[mode]
        ctx = FindingContext(scope=SCOPE, facts=(ctx.facts[0], fact("expected_vat", value)))
        evidence = ctx.facts
    elif mode == "wrong_rule":
        scope = SCOPE.model_copy(update={"rule_id": "R1_REQUIRED_DETAILS"})
        ctx = FindingContext(scope=scope, facts=tuple(
            item.model_copy(update={"scope": scope}) for item in ctx.facts
        ))
        evidence = ctx.facts
    elif mode == "wrong_action":
        draft = decision(action="REQUEST_MISSING_RECORD")
    elif mode == "unknown_template":
        draft = decision(template="invented")
    elif mode == "incomplete":
        draft = decision(refs={"stated_vat": "stated_vat"})
    elif mode == "unknown_ref":
        draft = decision(refs={"stated_vat": "unknown", "expected_vat": "expected_vat"})
    elif mode == "ambiguous":
        ctx = FindingContext(scope=SCOPE, facts=(
            *ctx.facts, fact("expected_vat", 26000, key="other_expected"),
        ))
        evidence = ctx.facts
    result = validate_recommendation(ctx, draft, evidence)
    assert not result.verified
    assert result.action == "MANUAL_REVIEW"
    assert result.report_treatment == "exclude"
    assert result.fact_ids == ()


@pytest.mark.parametrize("rule,action,template,values,treatment", [
    ("R1_REQUIRED_DETAILS", "REQUEST_CORRECTED_INVOICE", "supplier_trn_needs_review",
     {"supplier_trn_status": "missing"}, "supplier_note"),
    ("R1_REQUIRED_DETAILS", "REQUEST_CORRECTED_INVOICE", "required_detail_missing",
     {"missing_field": "invoice_date"}, "supplier_note"),
    ("R1_REQUIRED_DETAILS", "VERIFY_SUPPLIER_DETAILS", "verify_supplier_details",
     {"supplier_trn_status": "invalid"}, "exclude"),
    ("R3_CHECK_RECORD", "REQUEST_MISSING_RECORD", "missing_record",
     {"check_record_attached": False, "purchase_threshold_met": True}, "supplier_note"),
    ("R4_POSSIBLE_DUPLICATE", "REVIEW_POSSIBLE_DUPLICATE", "possible_duplicate",
     {"possible_duplicate": True, "candidate_invoice_ref": "invoice-other"}, "duplicate_summary"),
])
def test_rule_specific_templates(
    rule: str, action: str, template: str, values: dict[str, str | bool], treatment: str,
) -> None:
    scope = SCOPE.model_copy(update={"rule_id": rule})
    facts = tuple(fact(role, value, scope=scope) for role, value in values.items())
    ctx = FindingContext(scope=scope, facts=facts)
    result = validate_recommendation(
        ctx, decision(action=action, template=template, refs={key: key for key in values}), facts,
    )
    assert result.verified
    assert result.report_treatment == treatment
    assert check_numbers(result.en, ()) and check_numbers(result.ar, ())


def test_number_guard_exact_tokens_not_membership_only() -> None:
    assert check_numbers("AED 1,250.00 / ٢٤٠٫٠٠", ("1250.00", "240.00"))
    for text in ("240.00 250.01", "240.00 250.00 5%", "240.00", "240.00 240.00 250.00"):
        assert not check_numbers(text, ("240.00", "250.00"))
    assert check_numbers("INV-001 2026-12-04 ٥٪", ("INV-001", "2026-12-04", "5%"))
    assert not check_numbers("INV-01", ("INV-001",))


class Model:
    def __init__(self, draft: Decision) -> None:
        self.draft = draft

    async def complete(self, request: LLMRequest) -> LLMReply:
        return LLMReply(self.draft.model_dump_json(), TokenUsage(50, 10))


class NoTools:
    pass


def test_checked_investigator_finishes_authoritative_trace() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(ExecutionLimits(3, 2, 1000, 400, 1, 5, 1), lambda _: 100)
        budget = InvestigatorBudget(
            timeout_seconds=2, max_model_calls=2, max_tool_calls=0,
            max_output_tokens_per_call=200, max_total_output_tokens=400,
            max_context_bytes=8192, max_tool_result_bytes=1024, max_facts=16,
        )
        ctx = context()
        checkpoints: list[RunSnapshot] = []

        async def checkpoint(snapshot: RunSnapshot) -> None:
            checkpoints.append(snapshot)

        for run_id, draft, expected in (
            ("valid", decision(), "verified"),
            ("invalid", decision(template="invented"), "fallback"),
        ):
            result = await investigate_checked(
                run_id=run_id, context=ctx,
                adapter=LLMAdapter("fixture", "fixture", Model(draft), execution_budget=shared),
                source=NoTools(), budget=budget, checkpoint=checkpoint,  # type: ignore[arg-type]
            )
            assert result.snapshot.status == expected
            assert result.recommendation.verified == (expected == "verified")
            assert result.snapshot.model_calls == 1
            assert "240.00" not in result.snapshot.model_dump_json()
            assert checkpoints[-1] == result.snapshot
            restored = RunSnapshot.model_validate_json(result.snapshot.model_dump_json())
            assert restored == result.snapshot
            pending = checkpoints[-2]
            assert pending.status == "candidate_pending_guard"
            recovered = await recover_interrupted(pending)
            assert recovered.status == "fallback"
            assert recovered.model_calls == 1
            assert recovered.events[-1].outcome == "interrupted"
        assert shared.model_calls == 2

    asyncio.run(execute())
