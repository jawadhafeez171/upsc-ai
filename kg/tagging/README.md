# Question tagging

Tags each question against the knowledge graph (see `kg/SCHEMA.md` section 10) and stores them in the question
files as a `kg_tags` list. Old fields (`node_id`, `subject`, `domain`, `sub_topic`, `tags`) are left as they are.

## Steps

All tools are in `kg/tools/` and are run from the repo root.

1. **Prepare batches**: `python kg/tools/tag_prep.py`. This writes one batch per question file to `batches/<slug>.json` and
   `.txt` (question, options, answer, a shortened explanation, and suggested entities). `tag_prep.py catalog` writes
   the node lists per subject to `catalog/`.
2. **Tag**: write `results/<slug>.tsv`, one line per question:
   `key  primary  secondary  entities  angle  confidence  note`
   - `-` means empty. Lists are comma-separated.
   - `nid@1+3` means the node is tested by statements 1 and 3.
   - Exactly one primary per question.
3. **Check**: `python kg/tools/tag_check.py <slug>`. This validates every node ID, role and confidence, then writes
   `results/<slug>.jsonl` and updates `progress.json`.
4. **Review**: `python kg/tools/tag_review.py <name> <slugs...> [--all]`. This writes `kg/review/tagging-<name>.csv` and
   rebuilds `graph_gaps.csv` from notes that say "graph gap" or "no node". A question is flagged when any of these
   holds:
   - confidence is below 0.7
   - its subject differs from the old tag
   - it has a note
   - it falls in a random 5% sample (fixed seed)
5. **Merge**: `python kg/tools/tag_merge.py <slugs...> | --all [--dry-run]`. This adds `kg_tags` to the question files.
   - It only adds or replaces `kg_tags`, keeping each file's own formatting (indent, line endings, final newline).
   - It writes nothing for a file unless every question has exactly one result line, every result line matches a
     question, each has one primary, and every node exists in the graph.
   - After writing, it reads the file back and restores the original if anything other than `kg_tags` changed.
   - Re-running it is safe.

## Keys

A question's key is `<file>#<question_number>` (for example `upsc_pyq/2024.json#73`), or `#i<index>` when a file's
numbers are missing or repeat. Exams per folder are set in `FOLDER_EXAM` in `kg/tools/tag_common.py`.

## Status

UPSC CSE Prelims GS 2011–2025 and CSAT 2013–2026 are tagged and merged (2,620 questions). KPSC KAS Prelims
Papers I and II (2011, 2015, 2017, 2020, Aug 2024, Dec 2024; 12 files, 1,200 questions) are tagged and merged.
KSP Police Constable papers (2007–2026, 27 files, 2,700 questions) are tagged and merged. KSP PSI Paper II
(2016–2024, 24 files, 2,385 questions) is tagged and merged. KSP PSI Paper I (descriptive; 2017–2023, 14 files,
107 questions) is tagged and merged under `ksp.psi.p1`: essays use the essay map (`gsm.ess`) as primary with the
topic node as secondary, and translation and précis use the General Kannada nodes.
UPSC CAPF Paper I (2014–2026, 13 files, 1,625 questions) is tagged and merged. UPSC EPFO
(`epfo/epfo-all-papers.json`, EO/AO and APFC mixed, 1,060 questions) is tagged and merged under exam
`upsc.epfo.apfc`; the two `epfo-all-papers.backup-*.json` files are not tagged. KEA papers in `kea/` (64 files,
6,364 questions: recruitment GK and language/computer papers, coaching entrance tests, KSET Paper 1, GFGC Principal,
Welfare Officer labour law) are tagged and merged; exams per file are set in `FOLDER_EXAM`. The RDWSD AEE (Civil)
technical paper (`Engineering/2023_rdwsd_aee_p2.json`, 100 questions) is tagged against the Civil Engineering map (`civ`)
under `kpsc.aee_civil`.
Every tag is still `verified: false`.
