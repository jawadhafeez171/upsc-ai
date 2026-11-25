"""Quality checks for a current affairs write-up, run before anything is saved or published.

These are the guards from PLAN.md section 4a. They don't depend on which model wrote the text:
  * every quote (claims, MCQ proofs, fact changes) must appear word for word in the source
  * every number must appear in the source or in the reviewed description of a node it cites as background
  * no run of COPY_NGRAM words copied from the source outside quotes
  * MCQs: four distinct options, one valid answer, a proof quote
  * tags: frozen IDs of the right kind (topics for tags, syllabus lines for Mains angles)
  * length limits from the output shape
Errors block publishing (the item is retried on a stronger model). Warnings go to the review queue.

Usage (manual check of a file):  python -m pipelines.checks.writeup <writeup.json> <source.txt>
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field

from pipelines.common.graph import Graph
from pipelines.common.text import normalise, words

EXAMS = {"upsc", "kas", "kpsc_other", "epfo", "capf", "teaching"}
DIGEST_WORDS = (120, 180)          # target; hard limits are 15% outside
BACKGROUND_MAX = 100
WHY_MAX = 80
COPY_NGRAM = 12                    # this many consecutive source words outside a quote = copied text
MAX_SECONDARY = 4
MAX_MCQS = 2
ANGLE_POINTS = (2, 5)
POINT_MAX_WORDS = 25
_NUM = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?")


@dataclass
class Result:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.errors

    def as_dict(self) -> dict:
        return {"ok": self.ok, "errors": self.errors, "warnings": self.warnings}


def numbers(text: str) -> set[str]:
    return {m.group(0).replace(",", "").rstrip(".") for m in _NUM.finditer(text or "")}


def _ngrams(ws: list[str], n: int) -> set[tuple]:
    return {tuple(ws[i:i + n]) for i in range(len(ws) - n + 1)}


def _count(text: str) -> int:
    return len((text or "").split())


def check(w: dict, source: str, graph: Graph) -> Result:
    r = Result()
    src_norm = normalise(source)

    def in_source(q: str) -> bool:
        q = normalise(q).strip(" .\"'")
        return len(q) >= 8 and q in src_norm

    # -- shape --------------------------------------------------------------------------------------------------
    need = {"story_id": str, "headline": str, "digest": str, "why_it_matters": str, "background": str,
            "background_nodes": list, "claims": list, "mcqs": list, "mains_angles": list, "tags": dict,
            "exams": list, "fact_changes": list}
    for k, t in need.items():
        if not isinstance(w.get(k), t):
            r.errors.append(f"field '{k}' missing or not {t.__name__}")
    if r.errors:
        return r

    # -- lengths ------------------------------------------------------------------------------------------------
    lo, hi = DIGEST_WORDS
    n = _count(w["digest"])
    if not lo * 0.85 <= n <= hi * 1.15:
        r.errors.append(f"digest is {n} words (allowed {lo}-{hi})")
    elif not lo <= n <= hi:
        r.warnings.append(f"digest is {n} words (target {lo}-{hi})")
    for k, mx in (("background", BACKGROUND_MAX), ("why_it_matters", WHY_MAX)):
        n = _count(w[k])
        if n > mx * 1.2:
            r.errors.append(f"{k} is {n} words (max {mx})")
        elif n > mx:
            r.warnings.append(f"{k} is {n} words (target max {mx})")

    # -- background must come from reviewed graph descriptions --------------------------------------------------
    bg_text = ""
    for nid in w["background_nodes"]:
        if not graph.valid(nid):
            r.errors.append(f"background node {nid} is not a frozen graph ID")
        else:
            bg_text += " " + graph.description(nid) + " " + graph.nodes[nid]["label"]
    if w["background"].strip() and not w["background_nodes"]:
        r.errors.append("background given without background_nodes")

    # -- quotes -------------------------------------------------------------------------------------------------
    if not w["claims"]:
        r.errors.append("no claims: every write-up needs its key facts backed by source quotes")
    for i, c in enumerate(w["claims"]):
        if not isinstance(c, dict) or not c.get("text") or not c.get("quote"):
            r.errors.append(f"claim {i + 1} needs text and quote")
        elif not in_source(c["quote"]):
            r.errors.append(f"claim {i + 1} quote not found in source: {c['quote'][:70]!r}")

    # -- numbers: in source, or in the background nodes' descriptions --------------------------------------------
    allowed = numbers(source) | numbers(bg_text)
    prose = " ".join([w["headline"], w["digest"], w["why_it_matters"], w["background"]]
                     + [c.get("text", "") for c in w["claims"] if isinstance(c, dict)])
    for num in sorted(numbers(prose) - allowed):
        r.errors.append(f"number {num} is not in the source or background nodes")

    # -- copied text ---------------------------------------------------------------------------------------------
    src_grams = _ngrams(words(source), COPY_NGRAM)
    for k in ("digest", "why_it_matters", "background"):
        if _ngrams(words(w[k]), COPY_NGRAM) & src_grams:
            r.errors.append(f"{k} copies {COPY_NGRAM}+ consecutive words from the source")

    # -- MCQs ----------------------------------------------------------------------------------------------------
    if len(w["mcqs"]) > MAX_MCQS:
        r.errors.append(f"{len(w['mcqs'])} MCQs (max {MAX_MCQS})")
    for i, q in enumerate(w["mcqs"], 1):
        if not isinstance(q, dict):
            r.errors.append(f"MCQ {i} is not an object")
            continue
        opts = q.get("options")
        if not isinstance(opts, list) or len(opts) != 4 or not all(isinstance(o, str) and o.strip() for o in opts):
            r.errors.append(f"MCQ {i} must have exactly 4 non-empty options")
        elif len({normalise(o) for o in opts}) != 4:
            r.errors.append(f"MCQ {i} has duplicate options")
        if q.get("answer") not in (0, 1, 2, 3):
            r.errors.append(f"MCQ {i} answer must be 0-3")
        if _count(q.get("stem", "")) < 6:
            r.errors.append(f"MCQ {i} stem is too short")
        if not q.get("explanation"):
            r.errors.append(f"MCQ {i} has no explanation")
        if not q.get("proof_quote") or not in_source(q["proof_quote"]):
            r.errors.append(f"MCQ {i} proof quote missing or not in source")
        # single digits are statement numbers in UPSC-style options ("1 and 2 only"), so only larger numbers are checked
        mcq_text = " ".join([q.get("stem", ""), q.get("explanation", ""), *(opts or [])])
        for num in sorted(x for x in numbers(mcq_text) - allowed if len(x.replace(".", "")) > 1):
            r.errors.append(f"MCQ {i}: number {num} is not in the source or background nodes")

    # -- tags ----------------------------------------------------------------------------------------------------
    tags = w["tags"]
    primary, secondary = tags.get("primary"), tags.get("secondary", [])
    if not primary or not graph.valid(primary):
        r.errors.append(f"primary tag {primary!r} is not a frozen graph ID")
    elif not graph.is_topic(primary):
        r.errors.append(f"primary tag {primary} must be a Prelims-style topic or subtopic (level 3-4)")
    if not isinstance(secondary, list):
        r.errors.append("secondary tags must be a list")
        secondary = []
    if len(secondary) > MAX_SECONDARY:
        r.errors.append(f"{len(secondary)} secondary tags (max {MAX_SECONDARY})")
    for s in secondary:
        if not graph.valid(s):
            r.errors.append(f"secondary tag {s!r} is not a frozen graph ID")
        elif s == primary:
            r.errors.append(f"secondary tag {s} repeats the primary")
    if len(set(secondary)) != len(secondary):
        r.errors.append("duplicate secondary tags")

    for i, a in enumerate(w["mains_angles"], 1):
        line, pts = (a or {}).get("line"), (a or {}).get("points", [])
        if not line or not graph.is_mains_line(line):
            r.errors.append(f"Mains angle {i}: {line!r} is not a GS Mains or Anthropology syllabus line")
        if not isinstance(pts, list) or not ANGLE_POINTS[0] <= len(pts) <= ANGLE_POINTS[1]:
            r.errors.append(f"Mains angle {i} needs {ANGLE_POINTS[0]}-{ANGLE_POINTS[1]} points")
        else:
            for p in pts:
                if _count(p) > POINT_MAX_WORDS:
                    r.warnings.append(f"Mains angle {i}: a point is over {POINT_MAX_WORDS} words")

    bad_exams = set(w["exams"]) - EXAMS
    if bad_exams or not w["exams"]:
        r.errors.append(f"exams must be a non-empty subset of {sorted(EXAMS)}; got {w['exams']}")

    # -- fact changes for the live knowledge base ---------------------------------------------------------------
    for i, f in enumerate(w["fact_changes"], 1):
        if not isinstance(f, dict) or not f.get("node") or not f.get("fact") or not f.get("new"):
            r.errors.append(f"fact change {i} needs node, fact and new value")
            continue
        if not graph.valid(f["node"]):
            r.errors.append(f"fact change {i}: {f['node']!r} is not a frozen graph ID")
        if not f.get("quote") or not in_source(f["quote"]):
            r.errors.append(f"fact change {i}: quote missing or not in source")

    # -- proper nouns not in the source or graph: possible invention, for the reviewer -----------------------------
    names = graph.known_names
    for m in re.finditer(r"(?<![.!?]\s)(?<!^)\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)", w["digest"]):
        nm = m.group(1)
        if normalise(nm) not in src_norm and nm.lower() not in names:
            r.warnings.append(f"name not in source or graph: {nm}")
    return r


def main(argv=None):
    argv = argv or sys.argv[1:]
    if len(argv) != 2:
        print(__doc__)
        return 2
    w = json.loads(open(argv[0], encoding="utf-8").read())
    res = check(w, open(argv[1], encoding="utf-8").read(), Graph())
    print(json.dumps(res.as_dict(), indent=1, ensure_ascii=False))
    return 0 if res.ok else 1


if __name__ == "__main__":
    sys.exit(main())
