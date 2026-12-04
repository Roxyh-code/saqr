"""Read-only tool dispatch. No model-provided scope, SQL, paths, URLs or amounts."""

import json
from typing import Literal, Protocol

from app.schemas.agent import AgentModel, Fact, FindingContext, FindingScope, ToolName

ToolStatus = Literal["found", "not_found", "unavailable"]
LookupStatus = Literal["found", "not_found", "unavailable", "rejected", "timeout", "failed"]


class ToolResult(AgentModel):
    scope: FindingScope
    status: ToolStatus
    facts: tuple[Fact, ...]


class EvidenceSource(Protocol):
    """Backend adapters must enforce authorization and independently verified provenance."""

    async def supplier_lookup(self, context: FindingContext) -> ToolResult:
        ...

    async def similar_invoices(self, context: FindingContext) -> ToolResult:
        ...

    async def rule_source_lookup(self, context: FindingContext) -> ToolResult:
        ...

    async def vat_calculator(self, context: FindingContext) -> ToolResult:
        """Delegate to the authoritative deterministic arithmetic service."""
        ...


async def invoke(
    source: EvidenceSource, tool: ToolName, context: FindingContext,
) -> ToolResult:
    if tool == "supplier_lookup":
        return await source.supplier_lookup(context)
    if tool == "similar_invoices":
        return await source.similar_invoices(context)
    if tool == "rule_source_lookup":
        return await source.rule_source_lookup(context)
    if tool == "vat_calculator":
        return await source.vat_calculator(context)
    raise ValueError("Unknown tool")


def checked_result(
    result: ToolResult,
    tool: ToolName,
    context: FindingContext,
    facts: dict[str, Fact],
    *,
    max_result_bytes: int,
    max_facts: int,
) -> tuple[LookupStatus, tuple[Fact, ...]]:
    if (
        not isinstance(result, ToolResult) or result.scope != context.scope
        or len(result.facts) > max_facts
        or (result.status == "found") != bool(result.facts)
        or len({fact.id for fact in result.facts}) != len(result.facts)
    ):
        return "rejected", ()
    for fact in result.facts:
        if (
            fact.scope != context.scope or fact.source != tool
            or (fact.id in facts and facts[fact.id] != fact)
        ):
            return "rejected", ()
    if len(set(facts) | {fact.id for fact in result.facts}) > max_facts:
        return "rejected", ()
    encoded = json.dumps(
        {"status": result.status, "facts": [fact.projection() for fact in result.facts]},
        ensure_ascii=False, separators=(",", ":"),
    ).encode("utf-8")
    if len(encoded) > max_result_bytes:
        return "rejected", ()
    return result.status, result.facts
