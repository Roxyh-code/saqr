"""Internal investigator contracts. The worker supplies verified, scoped facts."""

import json
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator

ToolName = Literal["supplier_lookup", "similar_invoices", "rule_source_lookup", "vat_calculator"]
Action = Literal[
    "REQUEST_CORRECTED_INVOICE", "REQUEST_MISSING_RECORD", "REVIEW_POSSIBLE_DUPLICATE",
    "VERIFY_SUPPLIER_DETAILS", "MANUAL_REVIEW", "NO_ACTION",
]
RuleId = Literal[
    "R1_REQUIRED_DETAILS", "R2_VAT_ARITHMETIC", "R3_CHECK_RECORD", "R4_POSSIBLE_DUPLICATE",
]
FactSource = Literal[
    "rule", "extraction", "supplier_lookup", "similar_invoices",
    "rule_source_lookup", "vat_calculator",
]
TOOLS: tuple[ToolName, ...] = (
    "supplier_lookup", "similar_invoices", "rule_source_lookup", "vat_calculator",
)
_ID = re.compile(r"[A-Za-z0-9_.:-]{1,160}")


def safe_id(value: str) -> bool:
    return bool(_ID.fullmatch(value))


class AgentModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)


class FindingScope(AgentModel):
    client_id: str
    batch_id: str
    invoice_id: str
    finding_id: str
    rule_id: RuleId
    ruleset_version: str

    @model_validator(mode="after")
    def validate_ids(self) -> "FindingScope":
        if not all(safe_id(value) for value in (
            self.client_id, self.batch_id, self.invoice_id,
            self.finding_id, self.ruleset_version,
        )):
            raise ValueError("Invalid server scope identifier")
        return self


class Fact(AgentModel):
    id: str
    role: str
    value: str | int | bool
    scope: FindingScope
    source: FactSource

    @model_validator(mode="after")
    def validate_fact(self) -> "Fact":
        if not safe_id(self.id) or not safe_id(self.role):
            raise ValueError("Invalid fact identifier or role")
        if isinstance(self.value, str) and (
            not self.value.strip() or len(self.value.encode("utf-8")) > 2048
        ):
            raise ValueError("Invalid or oversized fact text")
        if type(self.value) is int and abs(self.value) > 10**18:
            raise ValueError("Oversized fact integer")
        return self

    def projection(self) -> dict[str, str | int | bool]:
        return {"id": self.id, "role": self.role, "value": self.value, "source": self.source}


class FindingContext(AgentModel):
    scope: FindingScope
    facts: tuple[Fact, ...]

    @model_validator(mode="after")
    def validate_scope(self) -> "FindingContext":
        if len(self.facts) > 128 or len({fact.id for fact in self.facts}) != len(self.facts):
            raise ValueError("Invalid fact count or duplicate fact ID")
        if any(
            fact.scope != self.scope or fact.source not in ("rule", "extraction")
            for fact in self.facts
        ):
            raise ValueError("Initial facts must belong to the finding and trusted source")
        return self


class EvidenceRef(AgentModel):
    role: str
    fact_id: str

    @model_validator(mode="after")
    def validate_ref(self) -> "EvidenceRef":
        if not safe_id(self.role) or not safe_id(self.fact_id):
            raise ValueError("Invalid evidence reference")
        return self


class Decision(AgentModel):
    kind: Literal["tool", "recommendation"]
    tool: ToolName | None
    action: Action | None
    template_id: str | None
    evidence: list[EvidenceRef]

    @model_validator(mode="after")
    def validate_shape(self) -> "Decision":
        if self.kind == "tool":
            if (
                self.tool is None or self.action is not None
                or self.template_id is not None or self.evidence
            ):
                raise ValueError("Invalid tool decision")
        elif (
            self.tool is not None or self.action is None or self.action == "NO_ACTION"
            or self.template_id is None or not safe_id(self.template_id)
            or not 1 <= len(self.evidence) <= 16
            or len({ref.role for ref in self.evidence}) != len(self.evidence)
        ):
            raise ValueError("Invalid recommendation decision")
        return self


def _unique_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate decision property")
        result[key] = value
    return result


def _invalid_constant(_value: str) -> None:
    raise ValueError("Invalid JSON constant")


def decode_decision(raw: str) -> Decision:
    json.loads(raw, object_pairs_hook=_unique_keys, parse_constant=_invalid_constant)
    return Decision.model_validate_json(raw)
