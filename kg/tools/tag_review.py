"""Build a review sheet for tagged batches.

Usage: python kg/tools/tag_review.py <sheet-name> <slug> [<slug> ...] [--all]

Writes kg/review/tagging-<sheet-name>.csv. By default it lists only questions to look at: confidence below 0.7,
a new subject that differs from the old one, a note, and a random 5% sample of the rest (fixed seed). --all lists
every question (used for the pilot). The old tag is shown for comparison only.
"""
import csv
import json
import random
import sys

from tag_common import (BATCHES, DATA, OLD_SUBJECT_EQUIV, RESULTS, REVIEW, load_graph, load_old_graph,
                        question_keys, read_questions, subject_of)


def label(nodes, nid):
    return f"{nid} {nodes[nid]['label']}" if nid in nodes else nid


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    every = "--all" in sys.argv
    if len(args) < 2:
        sys.exit(__doc__)
    name, slugs = args[0], args[1:]
    nodes, old = load_graph(), load_old_graph()
    rng = random.Random(42)
    rows = []
    for slug in slugs:
        batch = json.loads((BATCHES / f"{slug}.json").read_text(encoding="utf-8"))
        qs = read_questions(DATA / batch["file"])
        by_key = dict(zip(question_keys(batch["file"], qs), qs))
        items = {i["key"]: i for i in batch["items"]}
        for line in open(RESULTS / f"{slug}.jsonl", encoding="utf-8"):
            rec = json.loads(line)
            q, item = by_key[rec["key"]], items[rec["key"]]
            tags = rec["kg_tags"]
            prim = next(t for t in tags if t["role"] == "primary")
            conf = prim.get("confidence", 1)
            old_id = q.get("node_id") or ""
            old_root = old_id.split(".")[0]
            new_sub = subject_of(prim["node_id"])
            same = old_root in OLD_SUBJECT_EQUIV and (new_sub in OLD_SUBJECT_EQUIV[old_root]
                                                      or new_sub.split(".")[0] in OLD_SUBJECT_EQUIV[old_root])
            flags = []
            if conf < 0.7:
                flags.append("low confidence")
            if old_id and not same:
                flags.append("subject differs from old")
            if rec.get("note"):
                flags.append("note")
            if not flags and not every:
                if rng.random() < 0.05:
                    flags.append("random sample")
                else:
                    continue
            ancestors = [a for a in nodes[prim["node_id"]].get("ancestors", [])]
            path = " › ".join(nodes[a]["label"] for a in ancestors + [prim["node_id"]])
            rows.append({
                "key": rec["key"],
                "question": (item["question"] or "")[:220],
                "answer": item.get("answer") or "",
                "new_primary": label(nodes, prim["node_id"]),
                "new_path": path,
                "angle": prim.get("angle", ""),
                "confidence": conf,
                "new_secondary": "; ".join(label(nodes, t["node_id"]) + (f" @{t['statements']}" if t.get("statements") else "")
                                           for t in tags if t["role"] == "secondary"),
                "new_entities": "; ".join(label(nodes, t["node_id"]) for t in tags if t["role"] == "entity"),
                "old_tag": f"{old_id} ({old[old_id]['name']})" if old_id in old else old_id,
                "note": rec.get("note", ""),
                "flags": "; ".join(flags),
                "your_decision": "",
            })
    # graph gaps noted while tagging, collected across all result files
    gaps = []
    for res in sorted(RESULTS.glob("*.jsonl")):
        for line in open(res, encoding="utf-8"):
            rec = json.loads(line)
            if any(w in (rec.get("note") or "").lower() for w in ("graph gap", "no node")):
                prim = next(t["node_id"] for t in rec["kg_tags"] if t["role"] == "primary")
                gaps.append({"key": rec["key"], "tagged_to": label(nodes, prim), "gap": rec["note"]})
    with open(RESULTS.parent / "graph_gaps.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["key", "tagged_to", "gap"])
        w.writeheader()
        w.writerows(gaps)

    REVIEW.mkdir(parents=True, exist_ok=True)
    out = REVIEW / f"tagging-{name}.csv"
    with open(out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["key"])
        w.writeheader()
        w.writerows(rows)
    print(f"{out.relative_to(DATA.parents[1])}: {len(rows)} rows")


if __name__ == "__main__":
    main()
