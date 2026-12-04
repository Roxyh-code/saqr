"""Validate existing canonical bytes; never alter the OCR/viewer coordinate frame."""

from dataclasses import dataclass
from io import BytesIO

from PIL import Image

from app.integrations.llm_provider import VisionPage

_FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}


@dataclass(frozen=True, slots=True)
class PageLimits:
    max_pages: int
    max_pixels_per_page: int
    max_total_bytes: int

    def __post_init__(self) -> None:
        for value in (self.max_pages, self.max_pixels_per_page, self.max_total_bytes):
            if type(value) is not int or value <= 0:
                raise ValueError("Explicit positive page limits required")


def validate_pages(pages: tuple[VisionPage, ...], limits: PageLimits) -> None:
    if (
        not pages or len(pages) > limits.max_pages
        or any(page.index != i for i, page in enumerate(pages))
        or sum(len(page.content) for page in pages) > limits.max_total_bytes
    ):
        raise ValueError("Invalid canonical invoice page sequence or size")
    for page in pages:
        if page.width_px * page.height_px > limits.max_pixels_per_page:
            raise ValueError("Canonical page exceeds pixel limit")
        try:
            with Image.open(BytesIO(page.content)) as image:
                if (
                    image.format != _FORMATS[page.mime_type]
                    or image.size != (page.width_px, page.height_px)
                    or getattr(image, "n_frames", 1) != 1
                    or image.getexif().get(274, 1) != 1
                ):
                    raise ValueError("Canonical page metadata or orientation mismatch")
                image.load()
        except Exception:
            raise ValueError("Invalid canonical page image") from None
