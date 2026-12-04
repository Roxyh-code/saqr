"""Conservative exact same-line role-anchored matches, not factual verification."""

import math
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from typing import Literal

from app.integrations.ocr_tesseract import OCRPage, OCRWord
from app.schemas.extraction import InvoiceExtraction

_DIGITS = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٬٫−",
    "01234567890123456789,.-",
)
_MONEY = re.compile(r"(-?)([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?")
Kind = Literal["text", "money", "date"]


def _normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).translate(_DIGITS)
    return " ".join("".join(c for c in value if unicodedata.category(c) != "Cf").split())


def _label(value: str) -> str:
    return _normalize(value).casefold().strip(" :#")


def _money(value: str) -> int | None:
    text = _normalize(value).casefold()
    for currency in ("aed", "د.إ.", "د.إ"):
        if text.startswith(currency):
            text = text[len(currency):].strip()
            break
        if text.endswith(currency):
            text = text[:-len(currency)].strip()
            break
    matched = _MONEY.fullmatch(text)
    if not matched:
        return None
    sign, whole, fraction = matched.groups()
    digits = whole.replace(",", "")
    if len(digits) > 18:
        return None
    fils = int(digits) * 100 + int((fraction or "").ljust(2, "0"))
    return -fils if sign else fils


@dataclass(frozen=True, slots=True)
class FieldBox:
    field_key: str
    page: int
    x: float
    y: float
    width: float
    height: float
    confidence: float


@dataclass(frozen=True, slots=True)
class _Target:
    key: str
    value: str | int | date
    labels: tuple[str, ...]
    kind: Kind = "text"


def _targets(candidate: InvoiceExtraction) -> list[_Target]:
    result: list[_Target] = []

    def add(
        key: str, value: str | int | date | None, labels: tuple[str, ...], kind: Kind = "text",
    ) -> None:
        if value is not None and value != "":
            result.append(_Target(key, value, labels, kind))

    add("invoice_number", candidate.invoice_number,
        ("invoice no", "invoice number", "رقم الفاتورة"))
    add("invoice_date", candidate.invoice_date,
        ("invoice date", "تاريخ الفاتورة"), "date")
    add("supplier.name", candidate.supplier.name,
        ("supplier", "seller", "supplier name", "اسم المورد"))
    add("buyer.name", candidate.buyer.name,
        ("buyer", "customer", "buyer name", "اسم المشتري"))
    add("supplier.address", candidate.supplier.address,
        ("supplier address", "seller address", "عنوان المورد"))
    add("buyer.address", candidate.buyer.address,
        ("buyer address", "customer address", "عنوان المشتري"))
    add("supplier.trn", candidate.supplier.trn,
        ("supplier trn", "seller trn", "supplier tax registration number", "الرقم الضريبي للمورد"))
    add("buyer.trn", candidate.buyer.trn,
        ("buyer trn", "customer trn", "buyer tax registration number", "الرقم الضريبي للمشتري"))
    if candidate.currency == "AED":
        add("subtotal_fils", candidate.subtotal_fils,
            ("subtotal", "total before vat", "المجموع الفرعي"), "money")
        add("total_vat_fils", candidate.total_vat_fils,
            ("vat total", "total vat", "vat amount", "إجمالي الضريبة"), "money")
        add("grand_total_fils", candidate.grand_total_fils,
            ("grand total", "total including vat", "total incl vat", "الإجمالي شامل الضريبة"),
            "money")
    return result


def _matches(value: str, target: _Target) -> bool:
    if target.kind == "money":
        return _money(value) == target.value
    if target.kind == "date":
        return isinstance(target.value, date) and _normalize(value) == target.value.isoformat()
    return isinstance(target.value, str) and (
        _normalize(value).casefold() == _normalize(target.value).casefold()
    )


def _lines(page: OCRPage) -> list[list[OCRWord]]:
    grouped: dict[tuple[int, int, int], list[OCRWord]] = defaultdict(list)
    for word in page.words:
        grouped[(word.block, word.paragraph, word.line)].append(word)
    valid: list[list[OCRWord]] = []
    for row in grouped.values():
        ordered = sorted(row, key=lambda word: word.number)
        if [word.number for word in ordered] != list(range(1, len(ordered) + 1)):
            continue
        if any(
            min(word.left, word.top) < 0 or min(word.width, word.height) <= 0
            or word.left + word.width > page.width_px
            or word.top + word.height > page.height_px
            or not math.isfinite(word.confidence) or not 0 <= word.confidence <= 100
            for word in ordered
        ):
            continue
        valid.append(ordered)
    return valid


def _text(words: list[OCRWord]) -> str:
    return " ".join(word.text for word in words)


def _box(target: _Target, page: OCRPage, words: list[OCRWord], confidence: float) -> FieldBox:
    left = min(word.left for word in words)
    top = min(word.top for word in words)
    right = max(word.left + word.width for word in words)
    bottom = max(word.top + word.height for word in words)
    return FieldBox(
        target.key, page.index, left / page.width_px, top / page.height_px,
        (right - left) / page.width_px, (bottom - top) / page.height_px, confidence / 100,
    )


def align_fields(
    candidate: InvoiceExtraction, pages: tuple[OCRPage, ...], *, min_confidence: float,
) -> tuple[FieldBox, ...]:
    if (
        isinstance(min_confidence, bool) or not math.isfinite(min_confidence)
        or not 0 < min_confidence <= 100
        or any(page.index != i or min(page.width_px, page.height_px) <= 0
               for i, page in enumerate(pages))
    ):
        raise ValueError("Invalid alignment input or confidence threshold")
    result: list[FieldBox] = []
    lines = [(page, row) for page in pages for row in _lines(page)]
    for target in _targets(candidate):
        labels = {_label(label) for label in target.labels}
        matches: list[FieldBox] = []
        for page, row in lines:
            for split in range(1, len(row)):
                for label_words, value_words in ((row[:split], row[split:]),
                                                  (row[split:], row[:split])):
                    if _label(_text(label_words)) in labels and _matches(
                        _text(value_words), target,
                    ):
                        confidence = min(word.confidence for word in row)
                        matches.append(_box(target, page, value_words, confidence))
        if len(matches) == 1 and matches[0].confidence * 100 >= min_confidence:
            result.append(matches[0])
    return tuple(result)
