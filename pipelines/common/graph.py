"""Read-only access to the frozen knowledge graph (src/data/kg/*.json, built by kg/tools/build.py).

Pipelines tag content with node IDs; everything here exists so those tags can be checked and so prompts can be
given the right slice of the graph (one subject's topics, the Mains/Anthropology syllabus lines).
"""
from __future__ import annotations

import json
import re
from functools import cached_property
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KG_JSON = ROOT / "src" / "data" / "kg"
FROZEN = ROOT / "kg" / "frozen.txt"
MAPS = ("gsp", "gsm", "ant", "tch", "lng", "epf", "ent")

# GS Prelims subject codes (gsp.<code>.*) -> display name; used to route stories to a subject's topic list.
SUBJECTS = {
    "his": "History", "art": "Art & Culture", "geo": "Geography", "map": "Mapping", "pol": "Polity & Governance",
    "eco": "Economy", "env": "Environment & Ecology", "sci": "Science & Technology",
    "irl": "International Relations", "soc": "Society & Social Justice", "sec": "Internal Security",
    "gkn": "General Knowledge", "cmp": "Computer Knowledge",
}


class Graph:
    def __init__(self, kg_dir: Path = KG_JSON, frozen_file: Path = FROZEN):
        self.nodes: dict[str, dict] = {}
        for m in MAPS:
            path = kg_dir / f"{m}.json"
            self.nodes.update(json.loads(path.read_text(encoding="utf-8"))["nodes"])
        self.frozen: set[str] = set()
        if frozen_file.exists():
            for row in frozen_file.read_text(encoding="utf-8").splitlines():
                if row and not row.startswith("#"):
                    self.frozen.add(row.split("\t")[0])

    # -- validity -------------------------------------------------------------------------------------------
    def valid(self, nid: str) -> bool:
        """A tag is valid only if the node exists and its ID is frozen (so it can never be renumbered)."""
        return nid in self.nodes and (not self.frozen or nid in self.frozen)

    def is_topic(self, nid: str) -> bool:
        """Prelims-style topic or subtopic (levels 3-4) in any Prelims-style map."""
        n = self.nodes.get(nid)
        return bool(n) and nid.split(".")[0] in ("gsp", "tch", "lng", "epf") and n["level"] in (3, 4)

    def is_mains_line(self, nid: str) -> bool:
        """A GS Mains / Essay syllabus line, or an Anthropology line or sub-line."""
        n = self.nodes.get(nid)
        return bool(n) and n["kind"] in ("syllabus_line", "sub_line") and nid.split(".")[0] in ("gsm", "ant")

    # -- slices for prompts ---------------------------------------------------------------------------------
    def subject_topics(self, code: str) -> list[dict]:
        """Levels 3-4 of one GS Prelims subject, in ID order: [{id, label, path}]."""
        out = []
        for nid in sorted(self.nodes):
            if nid.startswith(f"gsp.{code}.") and self.nodes[nid]["level"] in (3, 4):
                n = self.nodes[nid]
                path = " > ".join(self.nodes[a]["label"] for a in n["ancestors"][1:] if a in self.nodes)
                out.append({"id": nid, "label": n["label"], "path": path})
        return out

    def mains_lines(self, include_anthropology: bool = False) -> list[dict]:
        maps = ("gsm", "ant") if include_anthropology else ("gsm",)
        return [
            {"id": nid, "no": n.get("official_no", ""), "label": n["label"]}
            for nid, n in sorted(self.nodes.items())
            if nid.split(".")[0] in maps and n["kind"] in ("syllabus_line", "sub_line")
        ]

    def description(self, nid: str) -> str:
        return self.nodes.get(nid, {}).get("description", "")

    # -- names, for checking proper nouns in generated text ------------------------------------------------
    @cached_property
    def known_names(self) -> set[str]:
        names = set()
        for n in self.nodes.values():
            for s in [n["label"], *n.get("aliases", [])]:
                s = re.sub(r"\s*\(.*?\)$", "", s).strip().lower()
                if s:
                    names.add(s)
        return names
