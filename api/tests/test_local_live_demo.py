"""Test bridge projection and local access, not real OpenAI execution."""

from unittest.mock import patch
from uuid import uuid4

from app.local_live_demo import finding_payload, local_access, narration
from app.models.enums import FindingStatus, Severity
from app.models.finding import InvoiceFinding


def test_loopback_gate() -> None:
    with patch.dict("os.environ", {"SAQR_LOCAL_LIVE_DEMO": "1"}):
        with patch("app.local_live_demo.get_settings") as settings:
            settings.return_value.app_env = "development"
            assert local_access("127.0.0.1:8000", "http://localhost:3000", "127.0.0.1")
            assert not local_access("127.0.0.1:8000", "https://other.example", "127.0.0.1")
            assert not local_access("other.example", None, "127.0.0.1")
            assert not local_access("localhost:8000", None, "192.0.2.1")
            settings.return_value.app_env = "production"
            assert not local_access("localhost:8000", None, "127.0.0.1")


def test_exact_rule_message_and_verified_alias_geometry() -> None:
    finding = InvoiceFinding(
        id=uuid4(), invoice_id=uuid4(), rule_id="R2_VAT_ARITHMETIC",
        field_key="totals.total_vat_fils", severity=Severity.HIGH,
        status=FindingStatus.OPEN, message="Verified rule message.",
        message_template_id="r2.vat_total_mismatch",
        boxes_json=[
            {"page": 0, "field_key": "total_vat_fils", "x": .4, "y": .5,
             "width": .1, "height": .03, "confidence": 90},
            {"page": 0, "field_key": "grand_total_fils"},
        ],
        evidence_json={"extracted_fils": 700, "recomputed_fils": 750, "difference_fils": -50},
        source_ref="fixture", ruleset_version="test",
    )
    payload = finding_payload(finding)
    assert payload["field_key"] == "total_vat_fils"
    assert payload["boxes"] == [
        {"page": 0, "field_key": "total_vat_fils", "x": .4, "y": .5,
         "width": .1, "height": .03},
    ]
    assert payload["evidence"] == [
        {"label": "Recorded amount", "value": "AED 7.00"},
        {"label": "Expected amount", "value": "AED 7.50"},
        {"label": "Difference", "value": "AED -0.50"},
    ]
    assert narration([finding]) == {
        "mood": "alarmed", "line": "Verified rule message.", "line_verified": True,
    }
    finding.status = FindingStatus.ACCEPTED
    assert narration([finding]) is None
