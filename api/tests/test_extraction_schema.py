import json

import pytest
from pydantic import ValidationError

from app.schemas.extraction import InvoiceExtraction, decode_extraction


def candidate() -> dict[str, object]:
    return {
        "document_label": "Tax invoice",
        "supplier": {"name": "شركة تجريبية", "address": None, "trn": "012345678901234"},
        "buyer": {"name": None, "address": None, "trn": None},
        "invoice_number": "INV-٠١",
        "invoice_date": "2026-12-03",
        "currency": "AED",
        "line_items": [{
            "description": "Example",
            "quantity": 1.5,
            "unit_price_fils": 10000,
            "taxable_amount_fils": 15000,
            "vat_rate": 5,
            "vat_amount_fils": 700,
        }],
        "subtotal_fils": 15000,
        "total_vat_fils": 700,
        "grand_total_fils": 15700,
        "source_language": "mixed",
        "extraction_warnings": [],
    }


def test_preserves_observed_source_even_if_arithmetic_is_wrong() -> None:
    value = decode_extraction(json.dumps(candidate()))
    assert value.supplier.trn == "012345678901234"
    assert value.invoice_number == "INV-٠١"
    assert value.total_vat_fils == 700  # correct arithmetic would be 750; do not repair
    assert value.line_items[0].vat_amount_fils == 700
    assert value.buyer.trn is None
    assert value.model_dump(mode="json") == candidate()


def test_nullable_fields_are_required_not_silently_filled() -> None:
    data = candidate()
    data["total_vat_fils"] = None
    assert decode_extraction(json.dumps(data)).total_vat_fils is None
    del data["total_vat_fils"]
    with pytest.raises(ValueError):
        decode_extraction(json.dumps(data))


@pytest.mark.parametrize("field,value", [
    ("subtotal_fils", "15000"),
    ("total_vat_fils", True),
    ("grand_total_fils", 1.25),
    ("invoice_date", "03/12/26"),
    ("invoice_date", "2026-02-30"),
    ("currency", "USD"),
    ("source_language", "fr"),
    ("line_items", None),
])
def test_invalid_types_fail_closed(field: str, value: object) -> None:
    data = candidate()
    data[field] = value
    with pytest.raises(ValueError):
        decode_extraction(json.dumps(data))


def test_extra_nested_fields_and_nonfinite_values_rejected() -> None:
    data = candidate()
    data["supplier"] = {"name": None, "address": None, "trn": None, "risk": "CLEAR"}
    with pytest.raises(ValueError):
        decode_extraction(json.dumps(data))
    data = candidate()
    data["line_items"] = [{
        "description": None, "quantity": float("nan"), "unit_price_fils": None,
        "taxable_amount_fils": None, "vat_rate": None, "vat_amount_fils": None,
    }]
    with pytest.raises(ValueError):
        decode_extraction(json.dumps(data))


def test_rejects_duplicate_json_keys_and_prose() -> None:
    raw = json.dumps(candidate())
    for malformed in ("Here is JSON: " + raw, raw[:-1] + ', "currency":"AED"}', "[]"):
        with pytest.raises(ValueError):
            decode_extraction(malformed)


def test_schema_required_and_no_extra_properties() -> None:
    schema = InvoiceExtraction.model_json_schema()
    assert set(schema["required"]) == set(schema["properties"])
    assert schema["additionalProperties"] is False
    for definition in schema["$defs"].values():
        assert set(definition["required"]) == set(definition["properties"])
        assert definition["additionalProperties"] is False
    with pytest.raises(ValidationError):
        InvoiceExtraction.model_validate({}, strict=True)
