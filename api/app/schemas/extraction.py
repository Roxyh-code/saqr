"""Unverified source readings, not normalized facts or tax findings."""

import json
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict

EXTRACTION_SCHEMA_VERSION = "invoice-extraction-v1"


class ExtractionFields(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)


class InvoiceParty(ExtractionFields):
    name: str | None
    address: str | None
    trn: str | None


class InvoiceLine(ExtractionFields):
    description: str | None
    quantity: float | None
    unit_price_fils: int | None
    taxable_amount_fils: int | None
    vat_rate: float | None
    vat_amount_fils: int | None


class InvoiceExtraction(ExtractionFields):
    document_label: str | None
    supplier: InvoiceParty
    buyer: InvoiceParty
    invoice_number: str | None
    invoice_date: date | None
    currency: Literal["AED", "other"] | None
    line_items: list[InvoiceLine]
    subtotal_fils: int | None
    total_vat_fils: int | None
    grand_total_fils: int | None
    source_language: Literal["en", "ar", "mixed", "unknown"]
    extraction_warnings: list[str]


def _unique_object(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON property")
        result[key] = value
    return result


def _reject_constant(_value: str) -> None:
    raise ValueError("Nonfinite JSON number")


def decode_extraction(raw: str) -> InvoiceExtraction:
    """Validate the provider's complete JSON, retaining nulls and source discrepancies."""
    # Standard JSON parser checks duplicate keys and non-standard NaN/Infinity.
    # Pydantic's strict JSON path permits ISO date strings, not numeric/date coercion.
    json.loads(raw, object_pairs_hook=_unique_object, parse_constant=_reject_constant)
    return InvoiceExtraction.model_validate_json(raw, strict=True)
