"""Step 2: merge the same story reported by several sources, and link follow-ups to earlier days' stories.

Reads content/ca/raw/<date>.json, writes content/ca/stories/<date>.json. No model is called here.
Matching is deliberately strict (a wrong merge hides a story; a missed merge only costs one extra triage line).

Usage:  python -m pipelines.ca.dedupe [--date YYYY-MM-DD]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path

from pipelines.common.text import jaccard, short_hash, tokens

ROOT = Path(__file__).resolve().parents[2]
CA = ROOT / "content" / "ca"
SAME_DAY = 0.52     # token Jaccard to merge two headlines from the same day
FOLLOW_UP = 0.6     # stricter, to link to a story from an earlier day
MIN_SHARED = 3      # and at least this many shared tokens
LOOKBACK_DAYS = 3
SOURCE_RANK = {"pib": 0, "prs": 1}   # official sources lead a merged story


def similar(a: set, b: set, threshold: float) -> bool:
    return len(a & b) >= MIN_SHARED and jaccard(a, b) >= threshold


def cluster(items: list[dict]) -> list[list[dict]]:
    parent = list(range(len(items)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    toks = [set(tokens(it["title"])) for it in items]
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if items[i]["link"] == items[j]["link"] or similar(toks[i], toks[j], SAME_DAY):
                parent[find(j)] = find(i)
    groups: dict[int, list[dict]] = {}
    for i, it in enumerate(items):
        groups.setdefault(find(i), []).append(it)
    return list(groups.values())


def lead(group: list[dict]) -> dict:
    return sorted(group, key=lambda it: (SOURCE_RANK.get(it["source"], 9), -len(it.get("summary", ""))))[0]


def earlier_stories(date: dt.date) -> list[dict]:
    out = []
    for k in range(1, LOOKBACK_DAYS + 1):
        p = CA / "stories" / f"{(date - dt.timedelta(days=k)).isoformat()}.json"
        if p.exists():
            out += json.loads(p.read_text(encoding="utf-8"))["stories"]
    return out


def run(date: dt.date) -> dict:
    raw = json.loads((CA / "raw" / f"{date.isoformat()}.json").read_text(encoding="utf-8"))
    prior = [(s, set(tokens(s["title"]))) for s in earlier_stories(date)]
    stories = []
    for group in cluster(raw["items"]):
        top = lead(group)
        t = set(tokens(top["title"]))
        follow = next((s["story_id"] for s, pt in prior if similar(t, pt, FOLLOW_UP)), None)
        stories.append({
            "story_id": f"{date.isoformat()}-{short_hash(top['link'], n=8)}",
            "title": top["title"],
            "summary": top.get("summary", ""),
            "lead_source": top["source"],
            "official": any(it["official"] for it in group),
            "china_sensitive": any(it["china_sensitive"] for it in group),
            "sections": sorted({it["section"] for it in group if it["section"]}),
            "ministry": next((it.get("ministry") for it in group if it.get("ministry")), ""),
            "follow_up_of": follow,
            "sources": [{"source": it["source"], "name": it["source_name"], "title": it["title"],
                         "link": it["link"], "published": it["published"], "official": it["official"]}
                        for it in group],
        })
    stories.sort(key=lambda s: (not s["official"], -len(s["sources"]), s["title"]))
    out = CA / "stories" / f"{date.isoformat()}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"date": date.isoformat(), "stories": stories}, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    merged = sum(1 for s in stories if len(s["sources"]) > 1)
    return {"file": str(out), "items": len(raw["items"]), "stories": len(stories), "merged": merged,
            "follow_ups": sum(1 for s in stories if s["follow_up_of"])}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--date", default=dt.date.today().isoformat())
    r = run(dt.date.fromisoformat(ap.parse_args(argv).date))
    print(f"{r['items']} items -> {r['stories']} stories ({r['merged']} merged from several sources, "
          f"{r['follow_ups']} follow-ups) -> {r['file']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
