from pathlib import Path

import pytest

from app.services.canonical_pages import validate_pages
from app.services.evaluation_dataset import BY_ID, CASES, render, write_fixture
from app.services.evaluation_harness import LIMITS, manifest


@pytest.mark.parametrize("case", [case for case in CASES if case.layout != "arabic"])
def test_fixed_synthetic_pages(case):
    rendered = render(case)
    validate_pages(rendered.pages, LIMITS)
    assert rendered == render(case)
    assert len(rendered.pages) == (2 if case.layout == "multipage" else 1)
    assert len(rendered.regions) == (0 if case.degraded else 3)
    for region in rendered.regions:
        assert region.page == len(rendered.pages) - 1
        assert 0 <= region.x < region.x + region.width <= 1
        assert 0 <= region.y < region.y + region.height <= 1


def test_independent_rule_oracles_and_context():
    assert len(BY_ID) == len(CASES) == 11
    clear = BY_ID["TC01"].oracle()
    assert clear.invoice_date and clear.supplier.trn and clear.buyer.trn
    assert clear.subtotal_fils == 15000 and clear.total_vat_fils == 750
    assert clear.grand_total_fils == 15750
    assert not BY_ID["TC01"].findings
    for key, field in (
        ("TC02", "total_vat_fils"), ("TC03", "subtotal_fils"), ("TC04", "grand_total_fils"),
    ):
        case = BY_ID[key]
        assert case.findings == (("R2_VAT_ARITHMETIC", "totals." + field),)
        assert getattr(case.oracle(), field) != getattr(clear, field)
        assert case.oracle().line_items == clear.line_items
    assert BY_ID["TC05"].oracle().supplier.trn is None
    assert BY_ID["TC06"].oracle() == clear
    assert BY_ID["TC06"].prior_case == "TC01"
    assert BY_ID["TC07"].total >= 1000000 and not BY_ID["TC07"].supporting_record


def test_generated_uploadable_files(tmp_path: Path):
    case = BY_ID["TC11"]
    rendered = render(case)
    name = write_fixture(case, rendered, tmp_path)
    assert name == "TC11.pdf"
    assert (tmp_path / name).read_bytes().startswith(b"%PDF")
    assert manifest(case, rendered, name)["prior_same_client_case"] is None
    obscured = BY_ID["TC08"]
    assert manifest(obscured, render(obscured), "TC08.png")["printed_oracle"] is None


def test_arabic_requires_explicit_font():
    with pytest.raises(ValueError, match="Arabic case requires"):
        render(BY_ID["TC10"])
