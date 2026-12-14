import asyncio
import json
from uuid import uuid4

import pytest

from app.agent.investigator import InvestigatorBudget, investigate_checked
from app.integrations.execution_budget import ExecutionBudget, ExecutionLimits
from app.integrations.llm_provider import LLMAdapter, LLMReply, LLMRequest
from app.schemas.agent import Fact, FindingContext, FindingScope
from app.services.investigator_evidence import PersistedRuleEvidence, _candidate_ids


def context(rule: str) -> FindingContext:
    scope = FindingScope(
        client_id=str(uuid4()), batch_id=str(uuid4()), invoice_id=str(uuid4()),
        finding_id=str(uuid4()), rule_id=rule, ruleset_version="demo-provisional-2026-12-03",
    )
    facts = ()
    if rule == "R4_POSSIBLE_DUPLICATE":
        facts = (Fact(id="duplicate", role="possible_duplicate", value=True,
                      scope=scope, source="rule"),)
    elif rule == "R2_VAT_ARITHMETIC":
        facts = (Fact(id="expected", role="expected_vat", value=500,
                      scope=scope, source="rule"),)
    return FindingContext(scope=scope, facts=facts)


@pytest.mark.parametrize(("rule", "tools"), [
    ("R1_REQUIRED_DETAILS", ()), ("R3_CHECK_RECORD", ()),
    ("R2_VAT_ARITHMETIC", ("vat_calculator",)),
    ("R4_POSSIBLE_DUPLICATE", ("similar_invoices",)),
])
def test_available_tools_are_scope_bound(rule, tools):
    ctx = context(rule)
    source = PersistedRuleEvidence(ctx, uuid4(), "unused")
    assert source.available_tools(ctx) == tools
    assert source.available_tools(context(rule)) == ()


@pytest.mark.parametrize(("count", "status"), [
    (None, "unavailable"), (0, "not_found"), (2, "found"),
])
def test_similar_lookup_returns_only_redacted_count(monkeypatch, count, status):
    ctx = context("R4_POSSIBLE_DUPLICATE")
    source = PersistedRuleEvidence(ctx, uuid4(), "unused")
    monkeypatch.setattr(PersistedRuleEvidence, "_load_count", lambda self, ctx: count)
    result = asyncio.run(source.similar_invoices(ctx))
    assert result.status == status
    assert [f.projection() for f in result.facts] == ([
        {"id": "similar:count", "role": "retained_duplicate_count",
         "value": count, "source": "similar_invoices"},
    ] if count else [])
    foreign = asyncio.run(source.similar_invoices(context("R4_POSSIBLE_DUPLICATE")))
    assert foreign.status == "unavailable" and not foreign.facts


def test_candidate_references_are_bounded_and_validated():
    candidate = uuid4()
    evidence = {"scope": "same_client_all_batches",
                "candidates": [{"candidate_invoice_id": str(candidate)}]}
    assert _candidate_ids(evidence) == (candidate,)
    assert _candidate_ids({**evidence, "scope": "all_clients"}) == ()
    assert _candidate_ids({**evidence, "candidates": [{"candidate_invoice_id": "bad"}]}) == ()
    assert _candidate_ids({**evidence, "candidates": evidence["candidates"] * 129}) == ()


class ToolOnly:
    def __init__(self, tool: str):
        self.tool = tool
        self.requests: list[LLMRequest] = []

    async def complete(self, request: LLMRequest) -> LLMReply:
        self.requests.append(request)
        return LLMReply(json.dumps({
            "kind": "tool", "tool": self.tool, "action": None,
            "template_id": None, "evidence": [],
        }))


@pytest.mark.parametrize(("tool", "calls"), [("supplier_lookup", 0), ("vat_calculator", 1)])
def test_hidden_or_repeated_tool_cannot_dispatch(tool, calls):
    async def run():
        ctx = context("R2_VAT_ARITHMETIC")
        source = PersistedRuleEvidence(ctx, uuid4(), "unused")
        transport = ToolOnly(tool)
        ledger = ExecutionBudget(ExecutionLimits(5, 3, 1000, 600, 0, 2, 1), lambda _: 100)
        result = await investigate_checked(
            run_id="tool-admission", context=ctx, source=source,
            adapter=LLMAdapter("fixture", "fixture", transport, execution_budget=ledger),
            budget=InvestigatorBudget(
                timeout_seconds=4, max_model_calls=3, max_tool_calls=2,
                max_output_tokens_per_call=200, max_total_output_tokens=600,
                max_context_bytes=8192, max_tool_result_bytes=1024, max_facts=16,
            ),
        )
        assert ledger.tool_calls == result.snapshot.tool_calls == calls
        assert not result.recommendation.verified
        projections = [json.loads(r.text_context or "{}") for r in transport.requests]
        assert projections[0]["available_tools"] == ["vat_calculator"]
        if calls:
            assert projections[1]["available_tools"] == []

    asyncio.run(run())
