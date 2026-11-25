"""Step 1 of the current affairs pipeline: fetch new items from every source.

Writes content/ca/raw/<date>.json and remembers what it has seen in content/ca/state/seen.json, so a re-run on the
same day only adds new items. No model is called here.

Usage:  python -m pipelines.ca.fetch [--date YYYY-MM-DD] [--only pib,th-national]
"""
from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import yaml

from pipelines.common.text import decode, short_hash, strip_html

ROOT = Path(__file__).resolve().parents[2]
SOURCES = Path(__file__).with_name("sources.yaml")
OUT = ROOT / "content" / "ca"
# PIB returns 403 to non-browser user agents, so a plain browser string is sent.
UA = {"User-Agent": "Mozilla/5.0"}
SEEN_DAYS = 30
MAX_AGE_HOURS = 48   # dated items older than this are skipped as "old"


def http_get(url: str, timeout: int = 30) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return decode(r.read(), r.headers.get_content_charset())


# -- parsers: each returns [{title, link, published, summary, ministry?}] ----------------------------------------
def parse_rss(text: str) -> list[dict]:
    root = ET.fromstring(text.lstrip("﻿"))
    out = []
    for it in root.iter("item"):
        get = lambda tag: (it.findtext(tag) or "").strip()
        pub = get("pubDate")
        try:
            published = email.utils.parsedate_to_datetime(pub).astimezone(dt.timezone.utc).isoformat() if pub else ""
        except (TypeError, ValueError):
            published = ""
        out.append({"title": strip_html(get("title")), "link": get("link"), "published": published,
                    "summary": strip_html(get("description"))[:600]})
    return out


def parse_pib_listing(text: str) -> list[dict]:
    """PIB 'all releases' page: <h3>Ministry</h3> followed by <a title=... href=...PRID=n>."""
    out, ministry = [], ""
    for m in re.finditer(r"<h3[^>]*>(.*?)</h3>|<a[^>]+title='([^']*)'[^>]+href='([^']*PRID=(\d+)[^']*)'", text, re.S):
        if m.group(1) is not None:
            ministry = strip_html(m.group(1))
            continue
        title, href, prid = strip_html(m.group(2)), m.group(3), m.group(4)
        link = "https://pib.gov.in/PressReleasePage.aspx?PRID=" + prid
        out.append({"title": title, "link": link, "published": "", "summary": "", "ministry": ministry,
                    "external_id": prid})
    return out


def parse_prs(text: str) -> list[dict]:
    seen, out = set(), []
    for href, title in re.findall(r'href="(/billtrack/[a-z0-9\-]+)"[^>]*>([^<]{10,200})<', text):
        if href in seen:
            continue
        seen.add(href)
        out.append({"title": strip_html(title), "link": "https://prsindia.org" + href, "published": "", "summary": ""})
    return out


PARSERS = {"rss": parse_rss, "pib_listing": parse_pib_listing, "prs_billtrack": parse_prs}


# -- filtering ---------------------------------------------------------------------------------------------------
def skip_reason(item: dict, rules: dict) -> str:
    link, title = item["link"].lower(), item["title"].lower()
    for s in rules.get("url_contains", []):
        if s in link:
            return f"url:{s}"
    for s in rules.get("title_contains", []):
        if s in title:
            return f"title:{s}"
    if item.get("ministry") and item["ministry"] in rules.get("pib_ministries", []):
        return f"ministry:{item['ministry']}"
    if not item["title"] or not item["link"]:
        return "empty"
    return ""


def age_reason(item: dict, now: dt.datetime, first_run: bool) -> str:
    """Skip old dated items; on a source's first run, undated items are backlog (recorded as seen, not emitted)."""
    if item.get("published"):
        age = now - dt.datetime.fromisoformat(item["published"])
        return "old" if age > dt.timedelta(hours=MAX_AGE_HOURS) else ""
    return "backlog" if first_run else ""


def china_sensitive(item: dict, words: list[str]) -> bool:
    hay = f" {item['title']} {item.get('summary', '')} ".lower()
    hay = re.sub(r"[^a-z0-9 ]", " ", hay)
    hay = f" {re.sub(' +', ' ', hay)} "
    return any((w if w.startswith(" ") else f" {w.strip()} ") in hay for w in words)


# -- state ---------------------------------------------------------------------------------------------------------
def load_seen(path: Path, today: dt.date) -> dict:
    seen = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    cutoff = (today - dt.timedelta(days=SEEN_DAYS)).isoformat()
    return {k: v for k, v in seen.items() if v >= cutoff}


def run(date: dt.date, only: set[str] | None = None, fetcher=http_get) -> dict:
    cfg = yaml.safe_load(SOURCES.read_text(encoding="utf-8"))
    seen_path = OUT / "state" / "seen.json"
    seen = load_seen(seen_path, date)
    raw_path = OUT / "raw" / f"{date.isoformat()}.json"
    day = json.loads(raw_path.read_text(encoding="utf-8")) if raw_path.exists() else {"date": date.isoformat(), "items": [], "skipped": [], "errors": []}

    report = {}
    now = dt.datetime.combine(date, dt.time(23, 59), dt.timezone.utc)
    for src in cfg["sources"]:
        if only and src["id"] not in only:
            continue
        try:
            items = PARSERS[src["kind"]](fetcher(src["url"]))
            if src["kind"] == "pib_listing":  # the listing shows the current day's releases only
                for it in items:
                    it["published"] = it["published"] or now.isoformat()
        except Exception as ex:  # one broken source must not stop the run
            day["errors"].append({"source": src["id"], "error": str(ex)[:300]})
            report[src["id"]] = f"ERROR {str(ex)[:80]}"
            continue
        new = skipped = 0
        first_run = not any(k.startswith(src["id"] + ":") for k in seen)
        for it in items:
            key = f'{src["id"]}:{short_hash(it["link"])}'
            if key in seen:
                continue
            seen[key] = date.isoformat()
            why = age_reason(it, now, first_run) or skip_reason(it, cfg.get("skip", {}))
            if why in ("old", "backlog"):
                skipped += 1
                continue
            if why:
                day["skipped"].append({"source": src["id"], "title": it["title"], "link": it["link"], "reason": why})
                skipped += 1
                continue
            day["items"].append({
                "id": key, "source": src["id"], "source_name": src["name"], "official": src["official"],
                "section": src.get("section", ""), "china_sensitive": china_sensitive(it, cfg.get("china_sensitive", [])),
                **it,
            })
            new += 1
        report[src["id"]] = f"{len(items)} listed, {new} new, {skipped} skipped"

    raw_path.parent.mkdir(parents=True, exist_ok=True)
    seen_path.parent.mkdir(parents=True, exist_ok=True)
    raw_path.write_text(json.dumps(day, ensure_ascii=False, indent=1), encoding="utf-8")
    seen_path.write_text(json.dumps(seen, indent=0, sort_keys=True), encoding="utf-8")
    return {"file": str(raw_path), "items": len(day["items"]), "skipped": len(day["skipped"]),
            "errors": len(day["errors"]), "sources": report}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--date", default=dt.date.today().isoformat())
    ap.add_argument("--only", default="", help="comma-separated source ids")
    a = ap.parse_args(argv)
    res = run(dt.date.fromisoformat(a.date), set(filter(None, a.only.split(","))) or None)
    for sid, line in res["sources"].items():
        print(f"  {sid:18} {line}")
    print(f"{res['items']} items, {res['skipped']} skipped, {res['errors']} source errors -> {res['file']}")
    return 1 if res["errors"] and not res["items"] else 0


if __name__ == "__main__":
    sys.exit(main())
