"""Check a batch's tagging results and convert them to kg_tags.

Usage: python kg/tools/tag_check.py <slug> [<slug> ...]

Reads  kg/tagging/results/<slug>.tsv   (written while tagging; one line per question, tab-separated):
         key  primary  secondary  entities  angle  confidence  note
       secondary / entities: comma-separated node IDs, each optionally with statements, e.g. gsp.pol.0086@1,3 is
       written gsp.pol.0086@1+3. Empty fields are "-". Lines starting with # are comments.
Writes kg/tagging/results/<slug>.jsonl (kg_tags per question, SCHEMA.md §10) only when there are no errors,
and updates kg/tagging/progress.json.
"""
import csv
import json
import sys
from datetime import date

from tag_common import BATCHES, RESULTS, TAGGING, load_graph

FIELDS = ["key", "primary", "secondary", "entities", "angle", "confidence", "note"]


def parse_ids(cell):
    out = []
    if cell.strip() in ("", "-"):
        return out
    for part in cell.split(","):
        part = part.strip()
        nid, _, st = part.partition("@")
        out.append((nid, st.replace("+", ",") if st else None))
    return out


def check(slug, nodes):
    batch = json.loads((BATCHES / f"{slug}.json").read_text(encoding="utf-8"))
    keys = [i["key"] for i in batch["items"]]
    src = RESULTS / f"{slug}.tsv"
    if not src.exists():
        return [f"{slug}: no results file {src.name}"], None
    errors, rows = [], {}
    with open(src, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            if not line.strip() or line.startswith("#"):
                continue
            cells = line.rstrip("\n").split("\t")
            if len(cells) < 6:
                errors.append(f"line {n}: expected at least 6 tab-separated fields, got {len(cells)}")
                continue
            cells += ["-"] * (len(FIELDS) - len(cells))
            r = dict(zip(FIELDS, cells))
            if r["key"] in rows:
                errors.append(f"line {n}: duplicate key {r['key']}")
            rows[r["key"]] = (n, r)
    missing = [k for k in keys if k not in rows]
    extra = [k for k in rows if k not in set(keys)]
    errors += [f"missing: {k}" for k in missing] + [f"not in batch: {k}" for k in extra]
    out = []
    for k in keys:
        if k not in rows:
            continue
        n, r = rows[k]
        try:
            conf = float(r["confidence"])
            assert 0 <= conf <= 1
        except (ValueError, AssertionError):
            errors.append(f"line {n} {k}: confidence must be 0-1")
            conf = 0
        prim = parse_ids(r["primary"])
        if len(prim) != 1:
            errors.append(f"line {n} {k}: exactly one primary required")
        tags, seen = [], set()
        for role, ids in (("primary", prim), ("secondary", parse_ids(r["secondary"])),
                          ("entity", parse_ids(r["entities"]))):
            for nid, st in ids:
                if nid not in nodes:
                    errors.append(f"line {n} {k}: unknown node {nid}")
                    continue
                if nid in seen:
                    errors.append(f"line {n} {k}: {nid} tagged twice")
                    continue
                if role == "entity" and not nid.startswith("ent."):
                    errors.append(f"line {n} {k}: {nid} is not an entity")
                if role != "entity" and nid.startswith("ent."):
                    errors.append(f"line {n} {k}: entity {nid} used as {role}")
                seen.add(nid)
                t = {"node_id": nid, "role": role}
                if role == "primary" and r["angle"] not in ("", "-"):
                    t["angle"] = r["angle"]
                if st:
                    t["statements"] = st
                t.update({"confidence": conf if role == "primary" else None, "source": "claude", "verified": False})
                tags.append({x: y for x, y in t.items() if y is not None})
        rec = {"key": k, "kg_tags": tags}
        if r["note"] not in ("", "-"):
            rec["note"] = r["note"]
        out.append(rec)
    return errors, out


def main():
    slugs = sys.argv[1:]
    if not slugs:
        sys.exit(__doc__)
    nodes = load_graph()
    prog_file = TAGGING / "progress.json"
    progress = json.loads(prog_file.read_text(encoding="utf-8")) if prog_file.exists() else {"batches": {}}
    failed = False
    for slug in slugs:
        errors, out = check(slug, nodes)
        if errors:
            failed = True
            print(f"{slug}: {len(errors)} error(s)")
            for e in errors[:40]:
                print("  ", e)
            continue
        with open(RESULTS / f"{slug}.jsonl", "w", encoding="utf-8") as f:
            for rec in out:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        low = sum(1 for r in out if r["kg_tags"][0].get("confidence", 1) < 0.7)
        progress["batches"][slug] = {"status": "tagged", "questions": len(out), "low_confidence": low,
                                     "checked": date.today().isoformat()}
        print(f"{slug}: OK, {len(out)} questions, {low} below 0.7 confidence")
    prog_file.write_text(json.dumps(progress, indent=1), encoding="utf-8")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
