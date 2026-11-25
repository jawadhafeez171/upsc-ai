# Content pipelines: Current Affairs and Anthropology

Status: design, 2026-11-25. Nothing below is built yet.

Both pipelines tag everything to the frozen knowledge graph (`src/data/kg/*.json`), so a news item or a note
points at the same node IDs the question bank will use.

## 1. Current Affairs (daily, scheduled)

```
fetch ──► dedupe ──► triage ──► write-up ──► review queue ──► publish
RSS/pages  by URL+    keep exam-   digest + MCQs +   status=draft    Supabase
           title      relevant     Mains angles +    (auto-approve   (ca_items,
                      items, tag   graph tags        after N days?)  ca_mcqs)
```

| Step | What it does | How |
|---|---|---|
| Fetch | Pull new items since the last run | PIB (English feed), The Hindu / Indian Express RSS, PRS bill pages, Karnataka govt news (karnatakavarthe.org) |
| Dedupe | Drop items already seen; merge the same story from several sources | URL + normalised-title hash, stored in `ca_sources` |
| Triage | One cheap call over all headlines: keep exam-relevant items, give each a subject and a first guess of graph topics | Claude, structured output |
| Write-up | Per kept item: what happened, why it matters, static background, 2 Prelims MCQs, Mains angles linked to GS Mains syllabus lines (and Anthropology Paper II lines for tribal news), primary + secondary graph tags, exam tags (UPSC / KAS / both) | Claude via the Batch API (half price, finishes within the hour) |
| Validate | Every tag must be a real frozen node ID; MCQ must have 4 options and one answer; no copied newspaper text | Script, before anything is saved |
| Publish | Write to Supabase; the site reads public rows | service_role key (bypasses RLS); tables readable by everyone, writable by nobody else |
| Monthly | On the 1st: roll the month's items into a compilation by subject | One Claude call per subject |

**Copyright rule:** newspapers are used for discovery only. We store the headline, link and our own write-up, never
their article text. PIB and other government releases may be summarised in full.

## 2. Anthropology (one-off builds plus daily news)

| Part | What it does | Runs |
|---|---|---|
| PYQ bank | Collect Anthropology optional papers (UPSC site PDFs), extract questions, tag each to its frozen syllabus line (`ant.*`) | Once, then yearly |
| Notes | Structured notes per syllabus line (55 lines): concepts, thinkers, examples, diagrams to draw, linked PYQs | Once, then on edits |
| Model answers | Answer framework for every PYQ: intro, body points, examples, diagram, conclusion | Once, then yearly |
| News | Tribal and anthropology news from the CA pipeline (PVTGs, FRA, Census, tribal schemes) is linked to Paper II lines | Daily, inside CA |

Notes and model answers are drafted by Claude and **marked draft until a person reviews them**; the review CSV
pattern from the graph (`kg/review/`) is reused.

## 3. Where it runs

Recommended: **GitHub Actions on a daily schedule** (free for this volume). Needs the project in a GitHub repository
(private is fine) with three secrets: `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
Every run's output is also committed to `content/ca/YYYY/MM/DD.json`, so there is a reviewable history.

## 4. Cost: minimal without losing quality

Rule: code does everything code can; Claude only writes. Output tokens ($20/M on Opus 5.5) are the real cost, so
the savings come from writing less, not from reading less.

Free wins (no quality cost, all applied):
1. **Code before Claude.** Dedupe, merge the same story across sources, skip sport/entertainment/city-crime sections
   by feed URL. ~300 headlines become ~150 at zero cost.
2. **Batch API.** 50% off every token, including cache reads. Nobody waits on a daily job.
3. **Prompt caching.** Instructions, examples and the subject's topic list form a fixed prefix; requests are grouped by
   subject so each prefix is read from cache (1-hour TTL, since a batch can run past 5 minutes).
4. **Send only what's needed.** RSS summary or PIB text, plus only the triaged subject's topics, not the whole graph.
5. **Fixed, short output shape.** Digest 120-180 words, background under 100, Mains angles as bullet points.
   MCQs only for items rated high-relevance (about half). A daily cap of the top ~30 items.
6. **Follow-ups update, not rewrite.** A continuing story adds a dated update to the existing item.
7. **Monthly compilation by code.** Grouping and ordering the month's items needs no model; Claude writes only a
   short intro per subject.
8. **Validator + retry only failures.** Bad JSON, unknown node IDs or malformed MCQs are re-run, not the whole day.

Tradeoffs, decided by measurement only (eval below):
- Effort: triage at `low`, write-ups at `medium` (Opus 5.5 default); test `low` for write-ups.
- Model: test Claude Sonnet 5.5 ($2/$10, half Opus's price) for write-ups. Triage stays on Opus at `low`: it costs
  ~$1.50/month, so a cheaper model there saves almost nothing.
- Anthropology notes and model answers stay on Opus 5.5: they are one-off and are the core study material.

Quality check before choosing: 30 real news items, each config's output scored side by side on a 5-point rubric
(accuracy, exam relevance, correct tags, MCQ quality, no copied text). Cost of the eval: about $5.
Keep the cheapest config that scores the same as Opus at `medium`.

| Job | Before | After free wins | If Sonnet 5.5 passes the eval |
|---|---|---|---|
| Daily CA | ~$45/month | ~$15-25/month | ~$8-12/month |
| Monthly compilation | ~$2/month | ~$0.20/month | same |
| Anthropology notes + answers (once) | ~$17 | ~$10 | stays on Opus |

Backstop: a monthly spend limit on the Anthropic workspace (suggest $40).

## 4a. Quality guards (needed most if Haiku writes)

Small models go wrong mainly by stating facts that are not in the source. Each guard below is code or a tiny call:

| Guard | How | Catches |
|---|---|---|
| Source-only facts | Prompt: use only the given source text. Each claim carries a quote from the source; code checks the quote exists verbatim | Invented facts |
| Numbers, dates, names | Code checks every number, date and proper noun in the output also appears in the source or the graph | Wrong figures, wrong names |
| Background from the graph | "Static background" is written from the tagged nodes' reviewed descriptions, not model memory | Outdated or wrong background |
| MCQ proof | Each MCQ's correct option carries a source quote that proves it; code checks it | Wrong answer keys |
| Blind re-answer | A second Haiku call answers each MCQ without the key; disagreement = drop or escalate | Ambiguous or wrong keys |
| Format | Structured output (JSON schema); tags chosen from an enum of frozen IDs; 4 distinct options, one answer | Broken output, invalid tags |
| Escalate | Anything failing a guard is rewritten by Opus 5.5 (expected ~10% of items) | Hard items |
| Human loop | Items publish as draft; a daily 5-item spot check; a "report an error" button on the site | What code cannot see |
| Tracking | Weekly error rate from checks + reports; above a set threshold, switch the writer model (one config line) | Drift |

Cost with Haiku writing and these guards: about $3-4/month.
What the guards cannot catch: weak exam relevance, poor emphasis, a subtle misreading of the source. The eval and
the spot checks are for those.

## 4b. Live knowledge base

Two parts, both built on the frozen graph IDs, so nothing new needs mapping.

### Topic pages that update themselves

One page per topic node (`/kb/<node id>`): GS Prelims topics, GS Mains lines, Anthropology lines, Teaching,
Languages and EPFO topics, plus entities (people, places, Acts) as short cards.

| Section | Filled by | Goes live |
|---|---|---|
| Core notes | Written once per topic (Sonnet; Opus for Anthropology), then edited by hand | After you approve |
| Key facts | Structured rows: fact, value, as-of date, source link (e.g. "Repo rate: <value>, as of <date>, RBI policy statement") | After you approve |
| Latest developments | Current affairs items tagged to this node, newest first | With the item itself |
| Linked | PYQs tagged here, Mains lines this topic is evidence for, also-in topics, entities | Automatically, from the graph |

**How a fact changes:** the daily write-up call also returns any key fact the news changes
(`node, fact, old value, new value, source quote`). Code checks the quote exists in the source, then the change
goes to a review queue. You approve or reject; the page shows the new value with its date, and the old value is
kept in the fact's history. This adds a few output tokens to calls already being made, so the daily cost barely moves.

### Browsable graph explorer

- Syllabus tree per exam: map → area → topic → subtopic, with counts of notes, PYQs and news items.
- Links on each node: Prelims topic ↔ Mains line (`evidence_for`), also-in topics, entities.
- Built from `src/data/kg/*.json` (already generated), loaded per map so 6,081 nodes stay fast.
- Navigation text follows the i18n layer (Kannada where translated, English fallback).

### Review queue

An admin-only page listing pending items: new notes, fact changes, flagged write-ups. Approve, edit or reject in
one click. Admin access is a role checked in RLS policies, not a hidden URL.

### Tables (Supabase, RLS on)

| Table | Holds | Public can read |
|---|---|---|
| `kb_pages` | node id, notes, status, version | approved rows only |
| `kb_facts` | node id, fact, value, as-of date, source | approved rows only |
| `kb_fact_history` | every past value of a fact | yes |
| `kb_changes` | proposed changes awaiting review | no (admin only) |
| `ca_items`, `ca_item_nodes` | news items and their node tags (primary + secondary) | published rows only |

### Cost

| Job | Cost |
|---|---|
| Core notes for ~1,100 topic pages (once, Sonnet; Anthropology on Opus) | ~$8-15 |
| Daily fact-change detection | ~$0.50/month extra |
| Explorer and pages | none (site code) |

## 5. Code layout

```
pipelines/
  common/     graph.py (load frozen nodes, validate tags), claude.py (client, batch helper), store.py (Supabase)
  ca/         fetch.py, triage.py, writeup.py, monthly.py, run_daily.py
  anthro/     pyq_collect.py, pyq_tag.py, notes.py, answers.py
  prompts/    one file per prompt, versioned
content/      generated JSON (committed)
supabase_migration_content_pipelines.sql
.github/workflows/ca-daily.yml
```

## 6. Decisions made

- 2026-11-25: the daily current affairs writer is chosen by a 5-item test (~$1): Claude Haiku 5.5 (with quality
  checks), Claude Sonnet 5.5, Claude Opus 5.5, a GPT mini-tier model, and DeepSeek on non-China items only. The 5 items
  are picked to cover different kinds of story: economy/scheme, international relations (the one China-related item,
  skipped for DeepSeek), science/environment, Karnataka, tribal/anthropology. Outputs are scored side by side
  (accuracy, exam relevance, tags, MCQ quality, no copied text) plus measured cost per item.
  5 items show clear quality gaps, not subtle ones; if two models score close, add 5 more items for those two only.
- Headline sorting and blind MCQ re-answer: Claude Haiku 5.5. Items that fail checks: Claude Opus 5.5.
- Anthropology notes and model answers: Claude Opus 5.5.
- Live knowledge base: topic pages + graph explorer; the pipeline drafts, the owner approves.
- Nothing is built until the owner says so.

## 7. Decisions needed

1. Anthropic API key (console.anthropic.com) with a monthly spend limit set.
2. GitHub repository for the scheduler (the project is not under git yet).
3. Supabase service_role key, stored only as a GitHub secret and in a local `.env` that is never committed.
4. Review: publish drafts straight to the site, or hold them until approved?
