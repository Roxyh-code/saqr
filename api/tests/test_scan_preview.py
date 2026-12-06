import asyncio
import shutil
from dataclasses import replace
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from app.integrations.llm_provider import VisionPage
from app.integrations.ocr_tesseract import OCRPage, OCRWord, TesseractOCR
from app.main import app
from app.services.scan_preview import inspect_frame


def page(
    vat: str = "7.50", total: str = "157.50", *,
    duplicate: bool = False, confidence: float = 96, rate: bool = True,
) -> OCRPage:
    lines = [
        "Taxable amount: AED 150.00",
        f"VAT (5%) (AED): {vat}" if rate else f"VAT total: AED {vat}",
        f"Total including VAT: AED {total}",
    ]
    if duplicate:
        lines.append("VAT total: AED 7.50")
    words = []
    for i, line in enumerate(lines, 1):
        x = 20
        for j, token in enumerate(line.split(), 1):
            width = len(token) * 10
            words.append(OCRWord(
                token, 1, 1, i, j, x, i * 50, width, 20,
                confidence if i == 2 else 96,
            ))
            x += width + 10
    return OCRPage(0, 800, 500, tuple(words))


def test_possible_vat_and_total_hints_use_original_amount_box() -> None:
    result = inspect_frame(page(vat="7.00"))
    assert result.status == "possible_mismatch"
    assert len(result.boxes) == 1
    box = result.boxes[0]
    assert box.field == "total_vat_fils"
    assert box.y == 100 / 500
    assert box.height == 20 / 500
    assert box.width == 40 / 800
    assert inspect_frame(page(total="157.00")).boxes[0].field == "grand_total_fils"
    assert inspect_frame(page()).status == "no_hint"


def test_ambiguous_low_confidence_and_missing_data_abstain() -> None:
    for source in (
        page(duplicate=True), page(confidence=60), OCRPage(0, 800, 500, ()),
    ):
        result = inspect_frame(source)
        assert result.status == "insufficient" and not result.boxes
    # No assumption about VAT rate if not explicitly stated.
    assert inspect_frame(page(vat="7.00", total="157.00", rate=False)).status == "no_hint"


def test_preview_route_accepts_jpeg_and_returns_only_geometry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_read(self, source, *, timeout_seconds):  # type: ignore[no-untyped-def]
        assert source.mime_type == "image/jpeg"
        assert timeout_seconds == 5.0
        return page(vat="7.00")

    monkeypatch.setattr(
        "app.api.v1.scan_preview.TesseractOCR.read", fake_read,
    )
    buffer = BytesIO()
    Image.new("RGB", (800, 500), "white").save(buffer, format="JPEG")
    client = TestClient(app)
    response = client.post(
        "/api/v1/scan-preview",
        files={"frame": ("preview.jpg", buffer.getvalue(), "image/jpeg")},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "possible_mismatch"
    assert set(payload) == {"status", "boxes"}
    assert set(payload["boxes"][0]) == {"field", "x", "y", "width", "height"}
    invalid = client.post(
        "/api/v1/scan-preview", files={"frame": ("bad.jpg", b"invalid", "image/jpeg")},
    )
    assert invalid.status_code == 422


def test_production_does_not_expose_preview(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", "production")
    response = TestClient(app).post(
        "/api/v1/scan-preview", files={"frame": ("bad.jpg", b"x", "image/jpeg")},
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AUTHORIZATION_NOT_CONFIGURED"


def test_split_columns_and_suffix_currency() -> None:
    source = page(vat="7.00")
    words = []
    for line in (1, 2, 3):
        row = [w for w in source.words if w.line == line]
        label = row[:-1] if line == 2 else row[:-2]
        for word in label:
            words.append(word)
        amount = row[-1]
        words.append(replace(amount, block=2, number=1, left=550))
        if line != 2:
            words.append(replace(row[-2], block=2, number=2, left=650))
    split = replace(source, words=tuple(words))
    result = inspect_frame(split)
    assert result.status == "possible_mismatch"
    assert result.boxes[0].field == "total_vat_fils"
    assert result.boxes[0].x == 550 / 800
    # A competing amount on the same physical row is not a unique match.
    competitor = replace(words[-1], block=3, number=1, line=2, top=100, left=700, text="8.00")
    ambiguous = replace(split, words=(*split.words, competitor))
    assert inspect_frame(ambiguous).status == "insufficient"


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="real OCR binary required")
@pytest.mark.parametrize("scale", [1.0, 0.7])
@pytest.mark.parametrize(("vat", "total", "expected"), [
    ("7.50", "157.50", "no_hint"),
    ("7.00", "157.50", "total_vat_fils"),
    ("7.50", "157.00", "grand_total_fils"),
])
def test_real_tesseract_jpeg_totals(vat: str, total: str, expected: str, scale: float) -> None:
    # Actual raster, not mocked OCR. Large, separated columns like a camera frame.
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 44)
    except OSError:
        pytest.skip("DejaVuSans test font unavailable")
    image = Image.new("RGB", (1400, 850), "white")
    draw = ImageDraw.Draw(image)
    draw.text((80, 65), "SYNTHETIC TAX INVOICE", font=font, fill="black")
    for y, label, value in (
        (270, "Taxable amount (AED)", "150.00"),
        (390, "VAT (5%) (AED)", vat),
        (510, "Grand total (AED)", total),
    ):
        draw.text((80, y), label, font=font, fill="black")
        draw.text((1000, y), value, font=font, fill="black")
    if scale < 1:
        image = image.resize((int(image.width * scale), int(image.height * scale)))
        image = image.filter(ImageFilter.GaussianBlur(0.5))
    stream = BytesIO()
    image.save(stream, format="JPEG", quality=85)
    source = VisionPage(0, "image/jpeg", stream.getvalue(), image.width, image.height)
    observed = asyncio.run(TesseractOCR("eng").read(source, timeout_seconds=10))
    result = inspect_frame(observed)
    if expected == "no_hint":
        assert result.status == "no_hint" and not result.boxes
    else:
        assert result.status == "possible_mismatch"
        assert result.boxes[0].field == expected
        assert result.boxes[0].x > 0.65
        expected_y = 390 if expected == "total_vat_fils" else 510
        assert result.boxes[0].y == pytest.approx(expected_y / 850, abs=0.03)
