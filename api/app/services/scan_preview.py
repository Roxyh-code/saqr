"""Read-only preliminary arithmetic hints for a single live camera snapshot."""

import math
from collections import defaultdict
from dataclasses import dataclass
from typing import Literal

from app.integrations.ocr_tesseract import OCRPage, OCRWord
from app.services.field_alignment import _explicit_aed, _label, _money, _money_label, _text

PreviewField = Literal["total_vat_fils", "grand_total_fils"]


@dataclass(frozen=True)
class Amount:
    fils: int
    words: tuple[OCRWord, ...]
    explicit_rate: bool = False
    taxable: bool = False


@dataclass(frozen=True)
class PreviewBox:
    field: PreviewField
    x: float
    y: float
    width: float
    height: float


@dataclass(frozen=True)
class Preview:
    status: Literal["insufficient", "no_hint", "possible_mismatch"]
    boxes: tuple[PreviewBox, ...] = ()


_LABELS = {
    "subtotal": "base",
    "sub total": "base",
    "taxable amount": "base",
    "total taxable amount": "base",
    "total excluding vat": "base",
    "total before vat": "base",
    "total excl vat": "base",
    "total excl. vat": "base",
    "total without vat": "base",
    "vat total": "vat",
    "total vat": "vat",
    "vat amount": "vat",
    "vat": "vat",
    "vat (5%)": "vat",
    "vat 5%": "vat",
    "vat @ 5%": "vat",
    "total vat amount": "vat",
    "value added tax": "vat",
    "grand total": "grand",
    "total including vat": "grand",
    "total inclusive of vat": "grand",
    "total incl vat": "grand",
    "total incl. vat": "grand",
    "total with vat": "grand",
    "total amount including vat": "grand",
}


def inspect_frame(page: OCRPage) -> Preview:
    """Conservative unique physical-row, explicit AED totals; never a tax finding."""
    if min(page.width_px, page.height_px) <= 0:
        return Preview("insufficient")
    rows: dict[tuple[int, int, int], list[OCRWord]] = defaultdict(list)
    for word in page.words:
        rows[word.block, word.paragraph, word.line].append(word)
    candidates: dict[str, list[Amount | None]] = defaultdict(list)
    lines = [sorted(row, key=lambda word: word.number) for row in rows.values()]

    def valid_words(row: list[OCRWord]) -> bool:
        return bool(row) and all(
            math.isfinite(word.confidence) and 75 <= word.confidence <= 100
            and min(word.left, word.top) >= 0
            and min(word.width, word.height) > 0
            and word.left + word.width <= page.width_px
            and word.top + word.height <= page.height_px
            for word in row
        ) and [word.number for word in row] == list(range(1, len(row) + 1))

    def physical_neighbors(row: list[OCRWord]) -> list[list[OCRWord]]:
        top = min(w.top for w in row)
        bottom = max(w.top + w.height for w in row)
        right = max(w.left + w.width for w in row)
        neighbors = []
        for other in lines:
            if other is row:
                continue
            ot = min(w.top for w in other)
            ob = max(w.top + w.height for w in other)
            if min(bottom, ob) - max(top, ot) >= 0.6 * min(bottom - top, ob - ot):
                # Only the unique non-overlapping value on the right is eligible.
                if min(w.left for w in other) >= right:
                    neighbors.append(other)
        return neighbors

    for row in lines:
        for end in range(len(row), 0, -1):
            label, currency_in_label = _money_label(_text(row[:end]))
            role = _LABELS.get(label)
            if role is None:
                continue
            amount_words = row[end:]
            separate = not amount_words
            if separate:
                neighbors = physical_neighbors(row)
                amount_words = neighbors[0] if len(neighbors) == 1 else []
            raw = _text(amount_words)
            fils = _money(raw)
            valid = (
                (currency_in_label or _explicit_aed(raw))
                and fils is not None and 0 <= fils <= 10**12
                and valid_words(row)
                and (not separate or valid_words(amount_words))
            )
            if valid and fils is not None:
                numbers = tuple(
                    w for w in amount_words if _label(w.text) not in ("aed", "د.إ", "د.إ.")
                )
                candidates[role].append(Amount(
                    fils, numbers, label in ("vat (5%)", "vat 5%", "vat @ 5%"),
                    label in ("taxable amount", "total taxable amount"),
                ))
            else:
                candidates[role].append(None)
            break

    def single(role: str) -> Amount | None:
        values = candidates[role]
        return values[0] if len(values) == 1 else None

    base, vat, grand = single("base"), single("vat"), single("grand")
    if base is None or vat is None or grand is None:
        return Preview("insufficient")
    if base.taxable and vat.explicit_rate and abs(vat.fils - (base.fils * 5 + 50) // 100) > 1:
        field: PreviewField = "total_vat_fils"
        amount = vat
    elif abs(grand.fils - base.fils - vat.fils) > 1:
        field = "grand_total_fils"
        amount = grand
    else:
        return Preview("no_hint")
    if not amount.words:
        return Preview("insufficient")
    left = min(w.left for w in amount.words)
    top = min(w.top for w in amount.words)
    right = max(w.left + w.width for w in amount.words)
    bottom = max(w.top + w.height for w in amount.words)
    return Preview("possible_mismatch", (PreviewBox(
        field, left / page.width_px, top / page.height_px,
        (right - left) / page.width_px, (bottom - top) / page.height_px,
    ),))
