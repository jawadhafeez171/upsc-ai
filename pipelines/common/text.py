"""Small text helpers shared by the pipelines: decoding, HTML stripping, normalising for comparison."""
from __future__ import annotations

import hashlib
import html
import re
import unicodedata

_QUOTES = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-",
                         " ": " "})
STOPWORDS = set("""a an the of in on at to for from by with and or as is are was were be been it its this that these those
into over under after before about amid against between during than then so not no new says said say will
can may also more most up out off s india india's indian""".split())


def decode(raw: bytes, declared: str | None = None) -> str:
    """Decode a response body: declared charset, then UTF-8, then Windows-1252 (PIB pages use it)."""
    for enc in (declared, "utf-8", "cp1252"):
        if not enc:
            continue
        try:
            return raw.decode(enc)
        except (UnicodeDecodeError, LookupError):
            continue
    return raw.decode("utf-8", errors="replace")


def strip_html(s: str) -> str:
    s = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", s or "", flags=re.S | re.I)
    s = re.sub(r"<br\s*/?>|</p>|</li>|</h\d>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"[ \t\r\f\v]+", " ", s)
    return re.sub(r"\n\s*\n+", "\n\n", s).strip()


def normalise(s: str) -> str:
    """For verbatim checks: unify quotes/dashes, collapse whitespace, lowercase."""
    s = unicodedata.normalize("NFKC", s or "").translate(_QUOTES)
    return re.sub(r"\s+", " ", s).strip().lower()


def tokens(s: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", normalise(s)) if t not in STOPWORDS and len(t) > 1]


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0


def short_hash(*parts: str, n: int = 12) -> str:
    return hashlib.sha1("\x1f".join(parts).encode("utf-8")).hexdigest()[:n]


def words(s: str) -> list[str]:
    return re.findall(r"[a-z0-9]+(?:['.][a-z0-9]+)*", normalise(s))
