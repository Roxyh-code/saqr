import asyncio
import shutil
from dataclasses import replace

import pytest

from app.integrations.ocr_tesseract import TesseractOCR
from app.services.canonical_pages import validate_pages
from app.services.extraction_demo import CASES, LIMITS, evaluate_case, render_case, run_case
from app.services.extraction_reliability import assess_reliability
from app.services.field_alignment import FieldBox


@pytest.mark.parametrize("case", CASES)
def test_golden_pages_and_printed_values(case):
    page = render_case(case)
    validate_pages((page,), LIMITS)
    assert page.width_px == 1500 and page.height_px == 800
    assert page.content == render_case(case).content
    oracle = case.oracle()
    assert oracle.total_vat_fils == case.printed_vat
    assert oracle.grand_total_fils == case.total
    assert oracle.line_items[0].vat_amount_fils == case.printed_vat


def test_oracle_does_not_bypass_source_evidence():
    case = CASES[1]
    oracle = case.oracle()
    absent = assess_reliability(oracle, (), min_confidence=80)
    report = evaluate_case(case, oracle, absent, mode="ocr_oracle")
    assert report["passed"] is False
    assert report["observed_printed_vat_fils"] is None

    # Isolated projection test: evidence is injected, not actual OCR.
    box = FieldBox("total_vat_fils", 0, .2, .58, .1, .03, 95)
    ready = replace(absent, r2_ready=True, issues=(), boxes=(box,))
    report = evaluate_case(case, oracle, ready, mode="live")
    assert report["passed"] is True
    assert report["observed_printed_vat_fils"] == 700
    assert report["expected_difference_fils"] == -50
    repaired = oracle.model_copy(update={"total_vat_fils": 750})
    assert evaluate_case(case, repaired, ready, mode="live")["passed"] is False
    wrong_row = replace(ready, boxes=(replace(box, y=.46),))
    assert evaluate_case(case, oracle, wrong_row, mode="live")["passed"] is False


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract not installed")
@pytest.mark.parametrize("case", CASES)
def test_real_local_ocr_against_known_answers(case):
    # Real local OCR, not a live LLM. OCR language availability is a prerequisite.
    report = asyncio.run(run_case(case, render_case(case), TesseractOCR("eng")))
    if report.get("error") == "OCR_UNAVAILABLE":
        pytest.skip("English Tesseract data not installed")
    assert report["mode"] == "ocr_oracle"
    assert report["passed"] is True, report
