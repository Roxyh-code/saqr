from dataclasses import replace

import pytest

from app.services.evaluation_dataset import BY_ID, render
from app.services.evaluation_harness import (
    AppObservations,
    Observation,
    ObservedFinding,
    box_matches,
    score_app,
    score_extraction,
    summarize,
)
from app.services.extraction_reliability import assess_reliability
from app.services.field_alignment import FieldBox


def test_geometry_uses_exact_field_page_and_source_region():
    region = render(BY_ID["TC02"]).regions[1]
    box = FieldBox(
        region.field_key, region.page, region.x, region.y, region.width, region.height, .95,
    )
    assert box_matches(region, box)
    assert not box_matches(region, replace(box, page=1))
    assert not box_matches(region, replace(box, field_key="subtotal_fils"))
    assert not box_matches(region, replace(box, x=0, y=0, width=1, height=1))


def test_no_ocr_is_not_a_successful_clean_invoice():
    case = BY_ID["TC01"]
    candidate = case.oracle()
    assessment = assess_reliability(candidate, (), min_confidence=80)
    row = score_extraction(case, render(case), candidate, assessment, mode="ocr_oracle")
    assert row["passed"] is False
    assert row["fields_scored"] == 0
    assert summarize([row])["exact_field_accuracy"] is None
    assert summarize([row])["finding_metrics"] is None


def test_live_field_fidelity_and_localization_are_separate():
    case = BY_ID["TC02"]
    candidate = case.oracle()
    rendered = render(case)
    empty = assess_reliability(candidate, (), min_confidence=80)
    boxes = tuple(FieldBox(r.field_key, r.page, r.x, r.y, r.width, r.height, .95)
                  for r in rendered.regions)
    assessment = replace(empty, r2_ready=True, boxes=boxes, issues=())
    good = score_extraction(case, rendered, candidate, assessment, mode="live")
    assert good["passed"] is True
    assert good["fields_correct"] == good["fields_scored"]
    repaired = candidate.model_copy(update={"total_vat_fils": 750})
    bad = score_extraction(case, rendered, repaired, assessment, mode="live")
    assert bad["passed"] is False
    assert bad["boxes_correct"] == good["boxes_correct"]
    assert summarize([good, bad])["input_tokens"] is None


def observations(*cases: Observation) -> AppObservations:
    return AppObservations(
        dataset_version="saqr-eval-v1", ruleset_version="demo-provisional-2026-12-03",
        source="actual_app", cases=list(cases),
    )


def finding(case_id: str) -> ObservedFinding:
    rule, field = BY_ID[case_id].findings[0]
    return ObservedFinding(rule_id=rule, field_key=field)


def test_app_metrics_do_not_reward_missing_or_wrong_findings():
    selected = tuple(BY_ID[key] for key in ("TC01", "TC02", "TC03", "TC04"))
    observed = observations(
        Observation(case_id="TC01", status="READY", findings=[finding("TC02")]),
        Observation(case_id="TC02", status="READY", findings=[finding("TC02")]),
        Observation(case_id="TC03", status="READY", findings=[]),
    )
    report = score_app(observed, selected)
    assert report["tp"] == report["fp"] == report["fn"] == 1
    assert report["finding_precision"] == report["finding_recall"] == .5
    assert report["passed"] == 1
    assert report["unscored_or_abstained"] == 1
    assert report["evaluated"] == 3


def test_review_and_context_are_explicit():
    selected = tuple(BY_ID[key] for key in ("TC06", "TC08", "TC09"))
    observed = observations(
        Observation(case_id="TC06", status="READY", findings=[finding("TC06")]),
        Observation(case_id="TC08", status="NEEDS_MANUAL_REVIEW", findings=[]),
        Observation(case_id="TC09", status="NEEDS_MANUAL_REVIEW", findings=[]),
    )
    report = score_app(observed, selected)
    assert report["passed"] == 2 and report["unscored_or_abstained"] == 2
    assert report["finding_recall"] is None
    assert report["manual_review_rate"] == 1
    assert report["evaluated"] == 2


def test_duplicate_observation_rejected():
    row = Observation(case_id="TC01", status="READY", findings=[])
    with pytest.raises(ValueError, match="Duplicate or unknown"):
        score_app(observations(row, row))
