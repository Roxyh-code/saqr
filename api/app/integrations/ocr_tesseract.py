"""Local Tesseract word coordinates in the canonical image space."""

import asyncio
import math
from dataclasses import dataclass, field
from typing import Literal, Protocol

from app.integrations.llm_provider import VisionPage

OCRErrorCode = Literal["OCR_UNAVAILABLE", "OCR_TIMEOUT", "OCR_INVALID_OUTPUT"]
_HEADER = (
    "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\t"
    "left\ttop\twidth\theight\tconf\ttext"
)


class OCRError(Exception):
    def __init__(self, code: OCRErrorCode) -> None:
        self.code = code
        super().__init__(code)


@dataclass(frozen=True, slots=True)
class OCRWord:
    text: str = field(repr=False)
    block: int
    paragraph: int
    line: int
    number: int
    left: int
    top: int
    width: int
    height: int
    confidence: float


@dataclass(frozen=True, slots=True)
class OCRPage:
    index: int
    width_px: int
    height_px: int
    words: tuple[OCRWord, ...] = field(repr=False)


class OCRReader(Protocol):
    async def read(self, page: VisionPage, *, timeout_seconds: float) -> OCRPage:
        ...


def parse_tsv(page: VisionPage, tsv: str) -> OCRPage:
    lines = tsv.splitlines()
    if not lines or lines[0].lstrip("\ufeff") != _HEADER:
        raise OCRError("OCR_INVALID_OUTPUT")
    words: list[OCRWord] = []
    for row in lines[1:]:
        parts = row.split("\t", 11)
        if len(parts) != 12 or parts[0] != "5" or not parts[11].strip():
            continue
        try:
            page_num, block, paragraph, line, number, left, top, width, height = (
                int(part) for part in parts[1:10]
            )
            confidence = float(parts[10])
        except ValueError:
            continue
        if (
            page_num != 1 or min(block, paragraph, line, number) < 1
            or min(left, top) < 0 or min(width, height) <= 0
            or left + width > page.width_px or top + height > page.height_px
            or not math.isfinite(confidence) or not 0 <= confidence <= 100
        ):
            continue
        words.append(OCRWord(
            parts[11].strip(), block, paragraph, line, number,
            left, top, width, height, confidence,
        ))
    return OCRPage(page.index, page.width_px, page.height_px, tuple(words))


class TesseractOCR:
    def __init__(self, languages: str = "eng+ara") -> None:
        if languages not in ("eng+ara", "ara+eng", "eng", "ara"):
            raise ValueError("Unsupported OCR languages")
        self._languages = languages

    async def read(self, page: VisionPage, *, timeout_seconds: float) -> OCRPage:
        if (
            isinstance(timeout_seconds, bool)
            or not math.isfinite(timeout_seconds) or timeout_seconds <= 0
        ):
            raise ValueError("Explicit finite OCR timeout required")
        process: asyncio.subprocess.Process | None = None
        try:
            async with asyncio.timeout(timeout_seconds):
                process = await asyncio.create_subprocess_exec(
                    "tesseract", "stdin", "stdout", "-l", self._languages,
                    "--psm", "3", "tsv",
                    stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
                output, diagnostics = await process.communicate(page.content)
        except TimeoutError:
            raise OCRError("OCR_TIMEOUT") from None
        except OSError:
            raise OCRError("OCR_UNAVAILABLE") from None
        finally:
            if process is not None and process.returncode is None:
                try:
                    process.kill()
                except ProcessLookupError:
                    pass
                await process.communicate()
        if (
            process is None or process.returncode != 0
            or b"Failed loading language" in diagnostics
            or b"Error opening data file" in diagnostics
        ):
            raise OCRError("OCR_UNAVAILABLE")
        try:
            return parse_tsv(page, output.decode("utf-8"))
        except UnicodeDecodeError:
            raise OCRError("OCR_INVALID_OUTPUT") from None
