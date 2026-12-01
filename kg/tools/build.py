"""Validate the v3 knowledge graph and generate site JSON + review sheets.

Usage (from the repo root):
    python kg/tools/build.py            validate, then write outputs
    python kg/tools/build.py --check    validate only

Rules: kg/SCHEMA.md §13. Any error exits non-zero and writes nothing.
Outputs:
    src/data/kg/<map>.json              generated; never edit by hand
    kg/review/<map>-<subject>.csv       one row per node, for review
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
KG = ROOT / "kg"
OUT_JSON = ROOT / "src" / "data" / "kg"
OUT_REVIEW = KG / "review"

MAPS = {"gsp", "gsm", "ant", "tch", "lng", "epf", "civ", "ent"}
PRELIMS_MAPS = {"gsp", "tch", "lng", "epf", "civ"}
PRELIMS_KINDS = {1: "subject", 2: "area", 3: "topic", 4: "subtopic", 5: "entity"}
MAINS_KINDS = {1: "paper", 2: "syllabus_line", 3: "theme", 4: "dimension"}
ID_RE = re.compile(r"^(gsp|gsm|ant|tch|lng|epf|civ|ent)\.[a-z]{3}\.\d{4}$")
RELS = {"part_of", "located_in", "led_to", "caused_by", "preceded_by", "succeeded_by", "founded_by",
        "built_by", "ruled_by", "influenced", "governed_by", "established_under", "amended_by",
        "judgment_on", "example_of", "evidence_for", "same_as"}
LABEL_MAX = 60
# entity type -> file/subject code used in ent IDs (ent.<code>.NNNN)
ENTITY_TYPES = {"article": "arl", "amendment": "amd", "case": "cas", "institution": "ins", "committee": "cmt",
                "law": "law", "schedule": "sch", "concept": "con", "person": "per", "scheme": "scm",
                "place": "plc", "report": "rep", "event": "evt", "species": "spc", "site": "sit", "thinker": "thk",
                "text": "txt"}
FIELDS = {"id", "level", "kind", "label", "aliases", "syllabus_text", "official_no",
          "description", "home", "also_in", "links", "exam_tags", "sources", "status", "entity_type", "place",
          "verified"}
# translation layer (kg/i18n/<lang>/): see kg/SCHEMA.md §14
I18N = KG / "i18n"
I18N_FIELDS = {"label", "aliases", "description", "status", "source", "method"}
I18N_STATUS = {"machine", "reviewed"}
I18N_METHODS = {"wikidata", "rule", "original", "glossary", "draft", "manual"}
I18N_LABEL_MAX = 90


EXAMS_DATA = {}


def load_exams():
    data = yaml.safe_load((KG / "exams.yaml").read_text(encoding="utf-8"))
    EXAMS_DATA.update(data)
    ids = {e["id"] for e in data["exams"]}
    groups = data.get("groups", {})
    for g, members in groups.items():
        unknown = set(members) - ids
        if unknown:
            sys.exit(f"exams.yaml: group {g} has unknown exams {sorted(unknown)}")
    # languages per exam body (central exams en+hi, Karnataka exams en+kn)
    languages, bodies = data.get("languages") or {}, data.get("bodies") or {}
    if "en" not in languages:
        sys.exit("exams.yaml: languages must include en")
    for b, info in bodies.items():
        langs = info.get("languages") or []
        if not langs or langs[0] != "en":
            sys.exit(f"exams.yaml: body {b} must list en first in languages")
        unknown = set(langs) - set(languages)
        if unknown:
            sys.exit(f"exams.yaml: body {b} has unknown languages {sorted(unknown)}")
    missing = sorted({e["id"].split(".")[0] for e in data["exams"]} - set(bodies))
    if missing:
        sys.exit(f"exams.yaml: exam bodies not listed under bodies: {missing}")
    for code in languages:
        if code != "en" and not (I18N / code / "language.yaml").exists():
            sys.exit(f"exams.yaml: language {code} has no kg/i18n/{code}/language.yaml")
    return ids, groups


def exam_languages():
    """{exam_id: [lang, ...]} from each exam's body."""
    bodies = EXAMS_DATA["bodies"]
    return {e["id"]: bodies[e["id"].split(".")[0]]["languages"] for e in EXAMS_DATA["exams"]}


def write_exams():
    langs = exam_languages()
    payload = {
        "schema": "kg/exams.yaml",
        "languages": EXAMS_DATA["languages"],
        "bodies": EXAMS_DATA["bodies"],
        "exams": [{"id": e["id"], "name": e["name"], "body": e["id"].split(".")[0], "type": e["type"],
                   "maps": e.get("maps", []), "status": e.get("status"), "languages": langs[e["id"]]}
                  for e in EXAMS_DATA["exams"]],
        "groups": EXAMS_DATA.get("groups", {}),
    }
    (OUT_JSON / "exams.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")


def load_nodes(errors):
    nodes, origin = {}, {}
    for path in sorted(KG.rglob("*.yaml")):
        if path.name == "exams.yaml" or "review" in path.parts or "i18n" in path.parts:
            continue
        rel = path.relative_to(ROOT).as_posix()
        doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        fmap, fsub = doc.get("map"), doc.get("subject")
        if fmap not in MAPS:
            errors.append(f"{rel}: unknown map {fmap!r}")
            continue
        for n in doc.get("nodes") or []:
            nid = n.get("id", "")
            where = f"{rel} [{nid or '?'}]"
            if not ID_RE.match(nid):
                errors.append(f"{where}: malformed id")
                continue
            # entity files may mix types (subject "*"); the entity_type check enforces the code instead
            if not (fmap == "ent" and fsub == "*") and not nid.startswith(f"{fmap}.{fsub}."):
                errors.append(f"{where}: id prefix does not match file map/subject {fmap}.{fsub}")
            if nid in nodes:
                errors.append(f"{where}: duplicate id (also in {origin[nid]})")
                continue
            extra = set(n) - FIELDS
            if extra:
                errors.append(f"{where}: unknown fields {sorted(extra)}")
            n["_map"] = fmap
            nodes[nid] = n
            origin[nid] = rel
    return nodes, origin


def expand(tags, groups):
    out = []
    for t in tags or []:
        out.extend(groups.get(t, [t]))
    return out


def validate(nodes, origin, exam_ids, groups, errors, warnings):
    retired_file = KG / "retired.txt"
    retired = set(retired_file.read_text(encoding="utf-8").split()) if retired_file.exists() else set()
    # frozen maps: every frozen id must survive (or be retired) and keep its official number
    frozen_file = KG / "frozen.txt"
    if frozen_file.exists():
        for row in frozen_file.read_text(encoding="utf-8").splitlines():
            if not row.strip() or row.startswith("#"):
                continue
            fid, _, fno = row.partition("\t")
            if fid in nodes:
                if (nodes[fid].get("official_no") or "") != fno:
                    errors.append(f"frozen.txt: {fid} official_no changed from {fno!r} to {nodes[fid].get('official_no')!r}")
            elif fid not in retired:
                errors.append(f"frozen.txt: frozen id {fid} is missing (restore it or add it to retired.txt)")
    for nid, n in nodes.items():
        where = f"{origin[nid]} [{nid}]"
        if nid in retired:
            errors.append(f"{where}: reuses a retired id")
        level = n.get("level")
        kinds = PRELIMS_KINDS if n["_map"] in PRELIMS_MAPS else MAINS_KINDS
        if n["_map"] == "ent":
            et_type = n.get("entity_type")
            if et_type not in ENTITY_TYPES:
                errors.append(f"{where}: entity_type {et_type!r} not allowed")
            elif nid.split(".")[1] != ENTITY_TYPES[et_type]:
                errors.append(f"{where}: entity_type {et_type} must use code ent.{ENTITY_TYPES[et_type]}")
            if level != 5:
                errors.append(f"{where}: entities must be level 5")
            h = nodes.get(n.get("home"))
            if h and (h["_map"] not in PRELIMS_MAPS or h.get("level") not in (3, 4)):
                errors.append(f"{where}: entity home must be a level-3/4 node in a Prelims-style map")
        elif level not in kinds or (n["_map"] in PRELIMS_MAPS and level == 5):
            errors.append(f"{where}: level {level!r} not allowed in map {n['_map']} (level-5 nodes live in ent)")
        label = (n.get("label") or "").strip()
        if not label:
            errors.append(f"{where}: empty label")
        elif len(label) > LABEL_MAX:
            errors.append(f"{where}: label is {len(label)} chars (max {LABEL_MAX})")
        if any(not isinstance(a, str) for a in n.get("aliases") or []):
            errors.append(f"{where}: aliases must be text (quote items containing commas or numbers)")
        home = n.get("home")
        if level == 1:
            if home:
                errors.append(f"{where}: level-1 node must not have a home")
            if "set" not in (n.get("exam_tags") or {}):
                errors.append(f"{where}: level-1 node needs exam_tags.set")
        else:
            if not home:
                errors.append(f"{where}: missing home")
            elif home not in nodes:
                errors.append(f"{where}: home {home} does not exist")
            elif n["_map"] != "ent" and nodes[home].get("level") != (level or 0) - 1:
                errors.append(f"{where}: home {home} is level {nodes[home].get('level')}, expected {level - 1}")
        for t in n.get("also_in") or []:
            if t not in nodes:
                errors.append(f"{where}: also_in {t} does not exist")
            elif t == home:
                errors.append(f"{where}: also_in repeats its home {t}")
        for link in n.get("links") or []:
            if link.get("rel") not in RELS:
                errors.append(f"{where}: unknown rel {link.get('rel')!r}")
            if link.get("to") not in nodes:
                errors.append(f"{where}: link target {link.get('to')} does not exist")
        et = n.get("exam_tags") or {}
        if set(et) - {"set", "add", "remove"}:
            errors.append(f"{where}: exam_tags keys must be set/add/remove")
        for key in ("set", "add", "remove"):
            for t in expand(et.get(key), groups):
                if t not in exam_ids:
                    errors.append(f"{where}: unknown exam tag {t!r}")
        if level in (1, 2) and not n.get("description"):
            warnings.append(f"{where}: missing description")
    # cycles via home
    for nid in nodes:
        seen, cur = set(), nid
        while cur:
            if cur in seen:
                errors.append(f"{origin[nid]} [{nid}]: home chain forms a cycle")
                break
            seen.add(cur)
            cur = nodes.get(cur, {}).get("home")


def resolve(nodes, groups):
    children, linked_from = defaultdict(list), defaultdict(list)
    for nid, n in nodes.items():
        if n.get("home"):
            children[n["home"]].append(nid)
        for t in n.get("also_in") or []:
            linked_from[t].append(nid)

    tag_cache = {}

    def tags_of(nid):
        if nid in tag_cache:
            return tag_cache[nid]
        n = nodes[nid]
        et = n.get("exam_tags") or {}
        base = expand(et["set"], groups) if "set" in et else (tags_of(n["home"]) if n.get("home") else [])
        result = [t for t in base if t not in set(expand(et.get("remove"), groups))]
        result += [t for t in expand(et.get("add"), groups) if t not in result]
        tag_cache[nid] = result
        return result

    def ancestors(nid):
        out, cur = [], nodes[nid].get("home")
        while cur:
            out.insert(0, cur)
            cur = nodes[cur].get("home")
        return out

    out = defaultdict(dict)
    for nid, n in nodes.items():
        kinds = PRELIMS_KINDS if n["_map"] in PRELIMS_MAPS else MAINS_KINDS
        out[n["_map"]][nid] = {
            "id": nid,
            "level": n.get("level"),
            "kind": n.get("kind") or kinds.get(n.get("level"), "entity"),
            "label": n["label"],
            "aliases": n.get("aliases", []),
            "syllabus_text": n.get("syllabus_text", ""),
            "official_no": n.get("official_no", ""),
            "description": n.get("description", ""),
            "home": n.get("home"),
            "ancestors": ancestors(nid),
            "children": children.get(nid, []),
            "also_in": n.get("also_in", []),
            "linked_from": linked_from.get(nid, []),
            "links": n.get("links", []),
            "exam_tags": tags_of(nid),
            "status": n.get("status", "draft"),
        }
    return out


def write_outputs(resolved, nodes):
    OUT_JSON.mkdir(parents=True, exist_ok=True)
    OUT_REVIEW.mkdir(parents=True, exist_ok=True)
    every = {i: n for mnodes in resolved.values() for i, n in mnodes.items()}
    for m, mnodes in resolved.items():
        roots = [i for i, n in mnodes.items() if n["level"] == 1]
        payload = {"map": m, "schema": "kg/SCHEMA.md", "roots": roots, "count": len(mnodes), "nodes": mnodes}
        (OUT_JSON / f"{m}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
        if m == "ent":
            continue  # entities appear in the review sheet of the subject they live under
        mnodes = every
        by_subject = defaultdict(list)
        for nid in resolved[m]:
            by_subject[nid.split(".")[1]].append(nid)
        for sub, ids in by_subject.items():
            ordered = []

            def walk(i, depth=0):
                ordered.append((i, depth))
                for c in mnodes[i]["children"]:
                    walk(c, depth + 1)
            for r in [i for i in ids if mnodes[i]["level"] == 1]:
                walk(r)
            with open(OUT_REVIEW / f"{m}-{sub}.csv", "w", encoding="utf-8-sig", newline="") as f:
                w = csv.writer(f)
                w.writerow(["id", "level", "tree", "label", "aliases", "description", "also_in", "exam_tags", "status",
                            "your_decision"])
                for i, d in ordered:
                    n = mnodes[i]
                    parent_tags = mnodes[n["home"]]["exam_tags"] if n["home"] in mnodes else None
                    tags = "(same as parent)" if n["exam_tags"] == parent_tags else "; ".join(n["exam_tags"])
                    w.writerow([i, n["level"], "    " * d + n["label"], n["label"], "; ".join(n["aliases"]),
                                n["description"],
                                "; ".join(mnodes[a]["label"] for a in n["also_in"] if a in mnodes),
                                tags, n["status"], ""])


def load_i18n(nodes, errors):
    """Read kg/i18n/<lang>/*.yaml. Returns {lang: {"meta": {...}, "entries": {id: entry}, "origin": {id: file}}}."""
    langs = {}
    if not I18N.exists():
        return langs
    for ldir in sorted(p for p in I18N.iterdir() if p.is_dir()):
        lang = ldir.name
        if lang not in (EXAMS_DATA.get("languages") or {}):
            errors.append(f"kg/i18n/{lang}: language not listed under languages in kg/exams.yaml")
        meta_file = ldir / "language.yaml"
        if not meta_file.exists():
            errors.append(f"kg/i18n/{lang}: missing language.yaml")
            continue
        meta = yaml.safe_load(meta_file.read_text(encoding="utf-8")) or {}
        entries, origin = {}, {}
        for path in sorted(ldir.glob("*.yaml")):
            if path.name in ("language.yaml", "glossary.yaml", "rules.yaml"):
                continue
            rel = path.relative_to(ROOT).as_posix()
            doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
            if doc.get("lang") != lang:
                errors.append(f"{rel}: lang must be {lang!r}")
            for nid, e in (doc.get("entries") or {}).items():
                where = f"{rel} [{nid}]"
                if nid not in nodes:
                    errors.append(f"{where}: no such node")
                    continue
                if nid in entries:
                    errors.append(f"{where}: duplicate entry (also in {origin[nid]})")
                    continue
                if not isinstance(e, dict):
                    errors.append(f"{where}: entry must be a mapping")
                    continue
                if set(e) - I18N_FIELDS:
                    errors.append(f"{where}: unknown fields {sorted(set(e) - I18N_FIELDS)}")
                label = (e.get("label") or "").strip()
                if not label:
                    errors.append(f"{where}: empty label")
                elif len(label) > I18N_LABEL_MAX:
                    errors.append(f"{where}: label is {len(label)} chars (max {I18N_LABEL_MAX})")
                if e.get("status") not in I18N_STATUS:
                    errors.append(f"{where}: status must be one of {sorted(I18N_STATUS)}")
                if e.get("method") not in I18N_METHODS:
                    errors.append(f"{where}: method must be one of {sorted(I18N_METHODS)}")
                if any(not isinstance(a, str) for a in e.get("aliases") or []):
                    errors.append(f"{where}: aliases must be text")
                entries[nid], origin[nid] = e, rel
        langs[lang] = {"meta": meta, "entries": entries, "origin": origin}
    return langs


def needed_nodes(resolved):
    """{lang: set(node ids)}: a node needs a language when any exam tagged on it is offered in that language."""
    ex_langs = exam_languages()
    need = defaultdict(set)
    for mnodes in resolved.values():
        for nid, n in mnodes.items():
            for t in n.get("exam_tags") or []:
                for lang in ex_langs.get(t, []):
                    need[lang].add(nid)
    return need


def write_i18n(langs, nodes, resolved):
    out_dir = OUT_JSON / "i18n"
    out_dir.mkdir(parents=True, exist_ok=True)
    need = needed_nodes(resolved)
    lines = []
    for lang, L in langs.items():
        entries, total = L["entries"], len(nodes)
        needed = need.get(lang, set())
        payload, stale = {}, []
        for nid, e in entries.items():
            is_stale = (e.get("source") or "") != nodes[nid]["label"]
            if is_stale:
                stale.append(nid)
            payload[nid] = {"label": e["label"], "aliases": e.get("aliases", []), "status": e["status"],
                            "stale": is_stale}
            if e.get("description"):
                payload[nid]["description"] = e["description"]
        reviewed = sum(1 for e in entries.values() if e["status"] == "reviewed")
        needed_done = len(needed & set(entries))
        cov = {"total": total, "translated": len(entries), "reviewed": reviewed, "stale": len(stale),
               "needed": len(needed), "needed_translated": needed_done}
        (out_dir / f"{lang}.json").write_text(json.dumps(
            {"lang": lang, "name": L["meta"].get("name", lang), "native_name": L["meta"].get("native_name", ""),
             "fallback": "en", "coverage": cov, "entries": payload}, ensure_ascii=False, indent=1), encoding="utf-8")
        with open(OUT_REVIEW / f"i18n-{lang}.csv", "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f)
            w.writerow(["id", "english", lang, "aliases", "method", "status", "stale", "your_decision"])
            for nid in sorted(entries):
                e = entries[nid]
                w.writerow([nid, nodes[nid]["label"], e["label"], "; ".join(e.get("aliases", [])), e.get("method"),
                            e["status"], "STALE" if nid in stale else "", ""])
        pct = 100 * needed_done / len(needed) if needed else 0
        lines.append(f"{lang}: {needed_done}/{len(needed)} needed nodes ({pct:.0f}%), {len(entries)} entries, "
                     f"reviewed {reviewed}, stale {len(stale)}")
    return lines


def main():
    check_only = "--check" in sys.argv
    errors, warnings = [], []
    exam_ids, groups = load_exams()
    nodes, origin = load_nodes(errors)
    validate(nodes, origin, exam_ids, groups, errors, warnings)
    langs = load_i18n(nodes, errors)
    for w in warnings:
        print("warning:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        sys.exit(f"{len(errors)} error(s); nothing written.")
    resolved = resolve(nodes, groups)
    summary = ", ".join(f"{m}: {len(v)}" for m, v in sorted(resolved.items()))
    if check_only:
        print(f"OK ({summary})")
        return
    write_outputs(resolved, nodes)
    write_exams()
    print(f"Built ({summary}); {len(warnings)} warning(s).")
    for line in write_i18n(langs, nodes, resolved):
        print("i18n", line)


if __name__ == "__main__":
    main()
