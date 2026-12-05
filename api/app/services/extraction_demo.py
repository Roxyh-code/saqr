"""Opt-in synthetic extraction acceptance; not the production VAT rule engine."""

import argparse
import asyncio
import json
import sys
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Literal

from PIL import Image, ImageDraw, ImageFont

from app.core.config import get_settings
from app.integrations.llm_provider import LLMAdapter, LLMError, VisionPage
from app.integrations.ocr_tesseract import OCRError, OCRReader, TesseractOCR
from app.integrations.openai_responses import OpenAIResponsesTransport
from app.schemas.extraction import InvoiceExtraction, InvoiceLine, InvoiceParty
from app.services.canonical_pages import PageLimits
from app.services.extraction import ExtractionService
from app.services.extraction_reliability import (
    ReliabilityAssessment,
    ReliabilityBudget,
    assess_reliability,
    read_reliably,
)

Mode = Literal["ocr_oracle", "live"]
LIMITS = PageLimits(1, 2_000_000, 2_000_000)


@dataclass(frozen=True, slots=True)
class GoldenCase:
    name: str
    number: str
    printed_vat: int
    expected_vat: int = 750

    @property
    def total(self) -> int:
        return 15_000 + self.printed_vat

    def oracle(self) -> InvoiceExtraction:
        return InvoiceExtraction(
            document_label="SYNTHETIC TEST INVOICE",
            supplier=InvoiceParty(name="Example Office Trading", address=None, trn=None),
            buyer=InvoiceParty(name="Example Customer", address=None, trn=None),
            invoice_number=self.number,
            invoice_date=None,
            currency="AED",
            line_items=[InvoiceLine(
                description="Supplies",
                quantity=2.0,
                unit_price_fils=7500,
                taxable_amount_fils=15000,
                vat_rate=5.0,
                vat_amount_fils=self.printed_vat,
            )],
            subtotal_fils=15000,
            total_vat_fils=self.printed_vat,
            grand_total_fils=self.total,
            source_language="en",
            extraction_warnings=[],
        )


CASES = (
    GoldenCase("correct", "GOLD-001", 750),
    GoldenCase("mismatch", "GOLD-002", 700),
)


def amount(fils: int) -> str:
    return f"{fils // 100}.{fils % 100:02d}"


def render_case(case: GoldenCase) -> VisionPage:
    """Generate only fixed synthetic inputs; never accept an arbitrary upload path."""
    image = Image.new("RGB", (1500, 800), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=40)

    def line(y: int, value: str) -> None:
        draw.text((48, y), value, font=font, fill="black")

    line(42, "SYNTHETIC TEST INVOICE")
    line(112, f"Invoice No: {case.number}")
    line(166, "Supplier: Example Office Trading")
    line(220, "Buyer: Example Customer")
    headers = ("Description", "Quantity", "Unit price", "Taxable amount", "VAT rate", "VAT amount")
    line(320, " ".join(headers))
    values = ("Supplies", "2", "75.00", "150.00", "5%", amount(case.printed_vat))
    for index, (header, value) in enumerate(zip(headers, values, strict=True)):
        prefix = " ".join(headers[:index]) + (" " if index else "")
        left = 48 + draw.textlength(prefix, font=font)
        center = left + draw.textlength(header, font=font) / 2
        x = 48 if index == 0 else center - draw.textlength(value, font=font) / 2
        draw.text((x, 365), value, font=font, fill="black")
    line(410, "Subtotal: AED 150.00")
    line(455, f"VAT total: AED {amount(case.printed_vat)}")
    line(500, f"Grand total: AED {amount(case.total)}")
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return VisionPage(0, "image/png", buffer.getvalue(), image.width, image.height)


def evaluate_case(
    case: GoldenCase,
    candidate: InvoiceExtraction,
    assessment: ReliabilityAssessment,
    *,
    mode: Mode,
) -> dict[str, object]:
    expected = case.oracle()
    # Compare against the fixed oracle, not a model's proposed legal outcome.
    matches = (
        candidate.invoice_number == expected.invoice_number
        and candidate.supplier.name == expected.supplier.name
        and candidate.buyer.name == expected.buyer.name
        and candidate.currency == expected.currency
        and candidate.line_items == expected.line_items
        and candidate.subtotal_fils == expected.subtotal_fils
        and candidate.total_vat_fils == expected.total_vat_fils
        and candidate.grand_total_fils == expected.grand_total_fils
        and not candidate.extraction_warnings
    )
    # The real printed VAT amount is on the VAT total row, not the line item.
    # Reject a box on another row even if the recognized amount is identical.
    vat_boxes = [
        box for box in assessment.boxes
        if box.field_key == "total_vat_fils" and box.page == 0
        and 0.55 <= box.y <= 0.625 and box.height > 0 and box.width > 0
        and 0 <= box.x < box.x + box.width <= 1 and box.y + box.height <= 1
    ]
    passed = matches and assessment.r2_ready and len(vat_boxes) == 1
    return {
        "case": case.name,
        "mode": mode,
        "passed": passed,
        "golden_values_match": matches,
        "r2_ready": assessment.r2_ready,
        "confirmed_vat_box": len(vat_boxes) == 1,
        "expected_printed_vat_fils": case.printed_vat,
        "expected_arithmetic_vat_fils": case.expected_vat,
        "expected_difference_fils": case.printed_vat - case.expected_vat,
        "observed_printed_vat_fils": candidate.total_vat_fils if passed else None,
        "issues": [
            {"field": issue.field_key, "reason": issue.reason}
            for issue in assessment.issues
        ],
    }


async def run_case(
    case: GoldenCase,
    page: VisionPage,
    ocr: OCRReader,
    extraction: ExtractionService | None = None,
) -> dict[str, object]:
    mode: Mode = "ocr_oracle" if extraction is None else "live"
    try:
        if extraction is None:
            # Known answers, real OCR only. This never demonstrates AI extraction.
            candidate = case.oracle()
            observed = await ocr.read(page, timeout_seconds=20)
            assessment = assess_reliability(candidate, (observed,), min_confidence=80)
            return evaluate_case(case, candidate, assessment, mode=mode)
        result = await read_reliably(
            extraction, ocr, (page,), limits=LIMITS,
            budget=ReliabilityBudget(45, 2048, 4096), min_confidence=80,
        )
        report = evaluate_case(
            case, result.extraction.candidate, result.assessment, mode=mode,
        )
        report["admitted_model_calls"] = result.admitted_calls
        report["retry_outcome"] = result.retry_outcome
        report["ocr_error"] = result.ocr_error
        return report
    except (LLMError, OCRError) as exc:
        return {"case": case.name, "mode": mode, "passed": False, "error": exc.code}


async def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--generate-only", action="store_true")
    mode.add_argument("--live", action="store_true")
    parser.add_argument("--output-dir", type=Path)
    args = parser.parse_args()
    if args.generate_only and args.output_dir is None:
        parser.error("--generate-only requires --output-dir")
    extraction = None
    if args.live:
        settings = get_settings()
        if (
            settings.llm_provider.lower() != "openai"
            or not settings.llm_model.strip()
            or not settings.llm_api_key.strip()
        ):
            parser.error("Live mode needs LLM_PROVIDER=openai, LLM_MODEL and LLM_API_KEY")
        extraction = ExtractionService(LLMAdapter(
            "openai", settings.llm_model, OpenAIResponsesTransport(settings.llm_api_key),
        ))
    if args.output_dir is not None:
        args.output_dir.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []
    for case in CASES:
        page = render_case(case)
        if args.output_dir is not None:
            (args.output_dir / f"{case.name}.png").write_bytes(page.content)
        if not args.generate_only:
            results.append(await run_case(case, page, TesseractOCR("eng"), extraction))
    if args.generate_only:
        print(json.dumps({"mode": "generate_only", "cases": [case.name for case in CASES]}))
        return 0
    print(json.dumps({"synthetic": True, "results": results}, indent=2))
    return 0 if all(result["passed"] is True for result in results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
