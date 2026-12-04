"""Numeric-token defense in depth for deterministic renderings, not a prose verifier."""

import re
import unicodedata
from collections import Counter

_TOKEN = re.compile(
    r"[A-Za-z][A-Za-z0-9_-]*[0-9][A-Za-z0-9_-]*"
    r"|[+-]?[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?(?:[-/][0-9]+)*(?:\s*%)?"
)
_GROUPED = re.compile(r"[+-]?[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]+)?%?")


def numeric_tokens(text: str) -> Counter[str]:
    normalized = unicodedata.normalize("NFKC", text).translate(
        str.maketrans({"٬": ",", "٫": ".", "٪": "%", "−": "-"})
    )
    normalized = "".join(
        str(unicodedata.decimal(char)) if char.isdecimal() else char
        for char in normalized
    )
    tokens: Counter[str] = Counter()
    for match in _TOKEN.finditer(normalized):
        token = match.group().replace(" ", "")
        if _GROUPED.fullmatch(token):
            token = token.replace(",", "")
        tokens[token] += 1
    return tokens


def check_numbers(text: str, expected_values: tuple[str, ...]) -> bool:
    """Require exact token multiplicity; caller supplies role-bound rendered values."""
    expected: Counter[str] = Counter()
    for value in expected_values:
        expected.update(numeric_tokens(value))
    return numeric_tokens(text) == expected
