# Content pipelines

Design: [docs/pipelines/PLAN.md](../docs/pipelines/PLAN.md). Everything tags content with frozen knowledge graph IDs
(`src/data/kg/*.json`, built by `kg/tools/build.py`).

## Built so far (no model calls)

| Step | Command | Output |
|---|---|---|
| 1. Fetch | `python -m pipelines.ca.fetch [--date YYYY-MM-DD] [--only pib,prs]` | `content/ca/raw/<date>.json` |
| 2. Merge stories | `python -m pipelines.ca.dedupe [--date YYYY-MM-DD]` | `content/ca/stories/<date>.json` |
| Checks | `python -m pipelines.checks.writeup <writeup.json> <source.txt>` | pass/fail with reasons |
| Tests | `python -m unittest discover -s pipelines/tests -t .` | |

Run from the project root. Needs Python 3.11+ and PyYAML (already used by `kg/tools/build.py`).

- Sources and skip rules: [ca/sources.yaml](ca/sources.yaml). Newspapers are discovery only (headline, link, feed
  summary); government sources may be summarised in full.
- `content/ca/state/seen.json` remembers fetched links for 30 days, so re-runs only add new items. On a source's
  first run, undated items are recorded as already seen (backlog); dated items older than 48 hours are skipped.
- Write-up format: [schemas/writeup.schema.json](schemas/writeup.schema.json). The checks in
  [checks/writeup.py](checks/writeup.py) must stay in step with it.

## Not built yet

Triage, write-ups and the 5-item model test (need API keys), publishing to Supabase (needs the service_role key),
the daily schedule (needs a GitHub repository), review queue page, topic pages, explorer, Anthropology.

## Database

`supabase_migration_content_pipelines.sql` (project root) creates the tables, RLS policies and `approve_change()`.
Run it after `supabase_rls_lockdown.sql`.
