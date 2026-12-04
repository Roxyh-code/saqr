import asyncio
import json
from io import BytesIO

import pytest
from PIL import Image

from app.integrations.llm_provider import LLMAdapter, LLMReply, LLMRequest, VisionPage
from app.integrations.ocr_tesseract import OCRError
from app.services.canonical_pages import PageLimits
from app.services.extraction import ExtractionService
from app.services.vision_ocr import read_invoice


class Transport:
    calls = 0

    async def complete(self, request: LLMRequest) -> LLMReply:
        self.calls += 1
        return LLMReply(json.dumps({
            "document_label": "Receipt",
            "supplier": {"name": None, "address": None, "trn": None},
            "buyer": {"name": None, "address": None, "trn": None},
            "invoice_number": None, "invoice_date": None, "currency": "AED",
            "line_items": [], "subtotal_fils": None, "total_vat_fils": 500,
            "grand_total_fils": None, "source_language": "en", "extraction_warnings": [],
        }))


class BrokenOCR:
    async def read(self, page: VisionPage, *, timeout_seconds: float):
        raise OCRError("OCR_UNAVAILABLE")


def test_ocr_failure_keeps_unverified_candidate_without_boxes() -> None:
    image = BytesIO()
    Image.new("RGB", (100, 200), "white").save(image, format="PNG")
    transport = Transport()
    result = asyncio.run(read_invoice(
        ExtractionService(LLMAdapter("test", "model", transport)), BrokenOCR(),
        (VisionPage(0, "image/png", image.getvalue(), 100, 200),),
        limits=PageLimits(2, 100000, 100000), timeout_seconds=2,
        max_output_tokens=1000, min_confidence=80,
    ))
    assert result.extraction.candidate.total_vat_fils == 500
    assert result.boxes == ()
    assert result.ocr_error == "OCR_UNAVAILABLE"
    assert transport.calls == 1


def test_bad_canonical_input_rejected_before_provider_call() -> None:
    transport = Transport()
    with pytest.raises(ValueError):
        asyncio.run(read_invoice(
            ExtractionService(LLMAdapter("test", "model", transport)), BrokenOCR(),
            (VisionPage(0, "image/png", b"bad", 100, 200),),
            limits=PageLimits(2, 100000, 100000), timeout_seconds=2,
            max_output_tokens=1000, min_confidence=80,
        ))
    assert transport.calls == 0
