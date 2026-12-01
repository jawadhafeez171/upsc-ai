"""Merge checked tag results (kg/tagging/results/<slug>.jsonl) into the question files as a `kg_tags` field.

Usage: python kg/tools/tag_merge.py <slug> [<slug> ...] | --all  [--dry-run]

Rules (see kg/tagging/README.md and kg/SCHEMA.md section 10):
- Only the `kg_tags` field is added (or replaced, so re-running is safe). Every other field, the order of
  questions and the file's own formatting (indent, line endings, final newline) stay exactly as they were.
- A file is skipped, and nothing is written, unless every question in it has exactly one result line, every
  result line matches a question, each tag list has exactly one primary, and every node ID is in the graph.
- After writing, the file is read back and compared with the original minus `kg_tags`.
"""
import json
import sys
from pathlib import Path

from tag_common import DATA, RESULTS, ROLES, load_graph, question_keys


def detect_format(raw, data):
    """(indent, newline, final_newline) that reproduces raw exactly, or None."""
    newline = "\r\n" if "\r\n" in raw else "\n"
    for indent in (2, 4):
        text = json.dumps(data, indent=indent, ensure_ascii=False)
        for tail in ("", "\n"):
            if (text + tail).replace("\n", newline) == raw:
                return indent, newline, tail
    return None


def dump(data, fmt):
    indent, newline, tail = fmt
    return (json.dumps(data, indent=indent, ensure_ascii=False) + tail).replace("\n", newline)


def load_results(slug):
    path = RESULTS / f"{slug}.jsonl"
    if not path.exists():
        raise SystemExit(f"{slug}: no results file {path}; run tag_check.py first")
    rows = [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]
    return {r["key"]: r["kg_tags"] for r in rows}


def validate_tags(key, tags, nodes):
    errs = []
    if sum(t.get("role") == "primary" for t in tags) != 1:
        errs.append(f"{key}: needs exactly one primary")
    for t in tags:
        if t.get("role") not in ROLES:
            errs.append(f"{key}: bad role {t.get('role')}")
        if t.get("node_id") not in nodes:
            errs.append(f"{key}: unknown node {t.get('node_id')}")
    return errs


def merge(slug, nodes, dry):
    res = load_results(slug)
    files = {k.split("#")[0] for k in res}
    if len(files) != 1:
        return [f"{slug}: results span several files {sorted(files)}"]
    rel = files.pop()
    path = DATA / rel
    raw = path.read_text(encoding="utf-8", newline="") if path.exists() else None
    if raw is None:
        return [f"{slug}: question file {path} not found"]
    data = json.loads(raw)
    if not isinstance(data, list):
        return [f"{slug}: {rel} is not a list of questions; not supported yet"]
    fmt = detect_format(raw, data)
    if fmt is None:
        return [f"{slug}: cannot reproduce the formatting of {rel}; not writing it"]

    keys = question_keys(rel, data)
    errs = []
    missing = [k for k in keys if k not in res]
    extra = sorted(set(res) - set(keys))
    if missing:
        errs.append(f"{slug}: {len(missing)} questions have no tags, e.g. {missing[:3]}")
    if extra:
        errs.append(f"{slug}: {len(extra)} result keys match no question, e.g. {extra[:3]}")
    for k in keys:
        if k in res:
            errs += validate_tags(k, res[k], nodes)
    if errs:
        return errs

    before = [{f: v for f, v in q.items() if f != "kg_tags"} for q in data]
    for q, k in zip(data, keys):
        q["kg_tags"] = res[k]
    out = dump(data, fmt)
    if dry:
        print(f"{slug}: OK (dry run), {len(data)} questions -> {rel}")
        return []
    path.write_text(out, encoding="utf-8", newline="")

    back = json.loads(path.read_text(encoding="utf-8", newline=""))
    after = [{f: v for f, v in q.items() if f != "kg_tags"} for q in back]
    if len(back) != len(data) or after != before or any("kg_tags" not in q for q in back):
        path.write_text(raw, encoding="utf-8", newline="")
        return [f"{slug}: read-back check failed; restored the original {rel}"]
    print(f"{slug}: merged {len(data)} questions -> {rel}")
    return []


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    if "--all" in sys.argv:
        args = sorted(p.stem for p in RESULTS.glob("*.jsonl"))
    if not args:
        raise SystemExit(__doc__)
    nodes = load_graph()
    errors = []
    for slug in args:
        errors += merge(slug, nodes, dry)
    if errors:
        print("\n".join(errors))
        raise SystemExit(f"{len(errors)} problem(s); files with problems were not written")


if __name__ == "__main__":
    main()
