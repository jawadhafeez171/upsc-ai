"""Prepare question files for tagging: one batch per question file, plus topic catalogs.

Usage:
  python kg/tools/tag_prep.py catalog                  # write kg/tagging/catalog/*.txt from the built graph
  python kg/tools/tag_prep.py upsc_pyq/2025.json ...   # write kg/tagging/batches/<slug>.json and .txt

Paths are relative to src/data. The .txt is the reading view used for tagging; it deliberately leaves out the
old node_id / subject / domain / sub_topic so tagging is done fresh. Entity candidates are found by name only.
"""
import hashlib
import json
import re
import sys
from collections import defaultdict

from tag_common import BATCHES, CATALOG, DATA, exam_for, load_graph, question_keys, read_questions, slug_for

MAX_ENTITIES = 15
EXPL_CHARS = 350


def write_catalogs(nodes):
    CATALOG.mkdir(parents=True, exist_ok=True)
    by_subject = defaultdict(list)
    for nid, n in nodes.items():
        parts = nid.split(".")
        by_subject[f"{parts[0]}.{parts[1]}" if len(parts) >= 3 else parts[0]].append(nid)
    for sub, ids in sorted(by_subject.items()):
        lines = []
        if sub.startswith("ent."):
            for nid in sorted(ids):
                n = nodes[nid]
                al = f" [{'; '.join(n['aliases'])}]" if n.get("aliases") else ""
                lines.append(f"{nid} | {n['label']}{al} | home {n.get('home') or '-'}")
        else:
            roots = [i for i in ids if not nodes[i].get("home") or nodes[i]["home"] not in ids]

            def walk(i, depth):
                n = nodes[i]
                al = f" [{'; '.join(n['aliases'])}]" if n.get("aliases") else ""
                desc = (n.get("description") or "").strip()
                desc = f" — {desc[:110]}" if desc else ""
                lines.append(f"{'  ' * depth}{i} L{n['level']} {n['label']}{al}{desc}")
                for c in n.get("children", []):
                    if c in ids:
                        walk(c, depth + 1)
            for r in sorted(roots):
                walk(r, 0)
        (CATALOG / f"{sub}.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"catalogs: {len(by_subject)} files in {CATALOG.relative_to(DATA.parents[1])}")


def home_subject(nodes, nid):
    home = nodes[nid].get("home") or ""
    parts = home.split(".")
    return ".".join(parts[:2]) if len(parts) >= 3 else parts[0]


# Which entity home subjects are worth suggesting for an exam (others are noise, e.g. grammar terms in GS papers).
ENTITY_SCOPE = {
    "upsc.cse.pre.csat": lambda s: s in ("gsp.qnt", "gsp.rsn"),
    "default": lambda s: not s.startswith(("gsp.qnt", "gsp.rsn", "lng", "tch")),
}


def entity_matcher(nodes):
    pats = []
    for nid, n in nodes.items():
        if not nid.startswith("ent.") or nid == "ent.con.0017":  # NOTA matches every "None of the above"
            continue
        for i, name in enumerate([n["label"]] + (n.get("aliases") or [])):
            name = re.sub(r"\s*\(.*?\)\s*", " ", name).strip()
            if len(name) < 4 and not (name.isupper() and len(name) >= 3):
                continue
            if i > 0 and " " not in name and not name.isupper():
                continue  # one-word aliases ("Sabha", "Nadu", "Cancer") match ordinary words too often
            # one-word names and acronyms must match exactly, so "equality" does not hit the entity "Equality"
            flags = 0 if (name.isupper() or " " not in name) else re.IGNORECASE
            pats.append((nid, home_subject(nodes, nid),
                         re.compile(rf"(?<![\w]){re.escape(name)}(?![\w])(?! Nadu)", flags)))
    return pats


def text_of(q, lang="english"):
    return {
        "question": (q.get(f"question_{lang}") or "").strip(),
        # UPSC files use option_a..d; KPSC and others use option_1..4.
        "options": [(q.get(f"option_{c}_{lang}") or q.get(f"option_{n}_{lang}") or "").strip()
                    for c, n in zip("abcd", "1234")],
        "passage": (q.get(f"passage_{lang}") or "").strip(),
        "explanation": (q.get(f"explanation_{lang}") or "").strip(),
    }


PREAMBLE = [
    re.compile(r"(?i)^directions?\s+for\s+the\s+following\b[^:]*:\s*"),
    re.compile(r"(?i)^(read|study|consider|examine)\s+the\s+(following|given)\b[^.:]*[.:]\s*"),
    re.compile(r"(?i)^your\s+answers?\s+to\s+these\s+items\b[^.]*\.\s*"),
    re.compile(r"(?i)^passage\s*[-–]?\s*\d+\s*:?\s*"),
]


def passage_id(text):
    """Same passage => same ID, whether or not a copy carries the "Directions ..." preamble or a "Passage-N" heading.

    The preamble is cut from the start of each line, not the whole line: some papers put the directions and the
    passage (or the graph/table description) on one line, and dropping those lines left an empty body, so every
    such passage got the same ID.
    """
    body = []
    for line in text.splitlines():
        s = line.strip()
        changed = True
        while s and changed:
            changed = False
            for p in PREAMBLE:
                s2 = p.sub("", s, count=1)
                if s2 != s:
                    s, changed = s2.strip(), True
        if s:
            body.append(s)
    norm = re.sub(r"\s+", " ", " ".join(body)).strip() or re.sub(r"\s+", " ", text).strip()
    return "P" + hashlib.sha1(norm.encode("utf-8")).hexdigest()[:6]


def prep_file(rel, nodes, pats):
    qs = read_questions(DATA / rel)
    keys = question_keys(rel, qs)
    exam = exam_for(rel)
    slug = slug_for(rel)
    items, view = [], [f"# batch {slug} · {rel} · exam {exam} · {len(qs)} questions", ""]
    passages = {}
    for key, q in zip(keys, qs):
        t = text_of(q)
        if not t["question"]:
            t = text_of(q, "kannada")
        blob = " ".join([t["question"], t["passage"]] + t["options"] + [t["explanation"][:600]])
        found = []
        in_scope = ENTITY_SCOPE.get(exam, ENTITY_SCOPE["default"])
        for nid, sub, p in pats:
            if nid not in found and in_scope(sub) and p.search(blob):
                found.append(nid)
            if len(found) >= MAX_ENTITIES:
                break
        pid = None
        if t["passage"]:
            pid = passage_id(t["passage"])
        items.append({"key": key, "exam": exam, "passage_id": pid, "answer": q.get("key_answer"),
                      "entity_candidates": found, **t})
        view.append(f"=== {key}")
        if pid:
            if pid not in passages:
                passages[pid] = True
                view.append(f"[{pid}] {t['passage']}")
            else:
                view.append(f"[{pid}: passage above]")
        view.append(f"Q: {t['question']}")
        view.append("   " + "  ".join(f"({c}) {o}" for c, o in zip("abcd", t["options"])) + f"   Ans: {q.get('key_answer')}")
        if t["explanation"]:
            view.append("   Expl: " + re.sub(r"\s+", " ", t["explanation"])[:EXPL_CHARS])
        if found:
            view.append("   Ent?: " + "; ".join(f"{i} {nodes[i]['label']}" for i in found))
        view.append("")
    BATCHES.mkdir(parents=True, exist_ok=True)
    (BATCHES / f"{slug}.json").write_text(json.dumps({"slug": slug, "file": rel, "exam": exam, "items": items},
                                                     ensure_ascii=False, indent=1), encoding="utf-8")
    (BATCHES / f"{slug}.txt").write_text("\n".join(view), encoding="utf-8")
    print(f"{slug}: {len(items)} questions, {sum(1 for i in items if i['entity_candidates'])} with entity candidates")


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    nodes = load_graph()
    if args == ["catalog"]:
        write_catalogs(nodes)
        return
    pats = entity_matcher(nodes)
    for rel in args:
        prep_file(rel.replace("\\", "/"), nodes, pats)


if __name__ == "__main__":
    main()
