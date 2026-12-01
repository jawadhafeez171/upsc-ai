# ExamNation Knowledge Graph v3: Schema

Status: **DRAFT, awaiting approval.** Nothing is built from this until it is approved.

This replaces the old graph (`src/data/knowledge_graph*.json`, `knowledge_graph.md`) completely. The old graph is removed once v3 is live (see §14).

---

## 1. Principles

1. **One concept, one node.** Nothing is copied. A concept that belongs in several places has one *home* and is *linked* from the others (§7).
2. **IDs never change.** IDs are permanent and never derived from names, so names can be fixed freely.
3. **Words aspirants use.** Every node has a short `label` in aspirant vocabulary, separate from any official wording.
4. **Official text stays verbatim.** Syllabus lines are copied from the official notification and never edited.
5. **Evidence over guesswork.** Exam tags come from official syllabi; depth comes from PYQ frequency.
6. **One source of truth.** YAML files in `kg/` are edited by hand. Everything else (site JSON, Supabase) is generated.

---

## 2. Maps

| Map | Purpose | Levels | Used by |
|---|---|---|---|
| `gsp` GS Prelims | Fact and concept map of General Studies | 5 | UPSC Prelims, KAS Prelims, PSI, PC, KEA, SSC, CAPF P-I |
| `gsm` GS Mains | Paper-wise map built on official syllabus lines | 4 | UPSC Mains GS1–4 + Essay, KAS Mains |
| `ant` Anthropology | Optional, Paper I & II, verbatim syllabus | 4 | UPSC Mains optional |
| `tch` Teaching | Teaching exams | 5 | KARTET, CTET, GPSTR, HSTR, KSET P-1, UGC-NET P-1 |
| `lng` Languages | Kannada & English | 5 | KPSC, KEA, KSP, SSC language papers, CSAT comprehension |
| `epf` EPFO | EPFO-specific subjects | 5 | EPFO EO/AO, APFC |
| `civ` Civil Engineering | Technical subjects of civil engineering | 5 | KPSC/KEA AE/AEE (Civil) technical papers |
| `ent` Entities | Shared registry of entities, including the gazetteer of places | — | All maps |

**Shared concept base** = the Prelims-style maps (`gsp`, `tch`, `lng`, `epf`, `civ`) plus `ent`. Mains maps (`gsm`, `ant`) do not define facts; their themes **link** to concept and entity nodes.

---

## 3. Levels

### Prelims-style maps (`gsp`, `tch`, `lng`, `epf`, `civ`): 5 levels
| L | Name | Example (Polity) | Example (Mapping) |
|---|---|---|---|
| 1 | Subject | Polity & Governance | Mapping |
| 2 | Area | Fundamental Rights | India |
| 3 | Topic | Right to Freedom (Art 19–22) | Rivers & Dams |
| 4 | Subtopic | Article 19: Six Freedoms | Peninsular Rivers |
| 5 | Entity | Article 19(1)(a) | Kaveri |

### Mains maps (`gsm`, `ant`): 4 levels
| L | Name | Example |
|---|---|---|
| 1 | Paper | GS2 / Anthropology Paper-I |
| 2 | Syllabus line (verbatim) | "Functions and responsibilities of the Union and the States…" |
| 2s | Sub-line (verbatim, only where the syllabus has (a), (b)…) | "(b) Historical particularism (Boas); Diffusionism (British, German and American)" |
| 3 | Theme | Federalism under strain |
| 4 | Dimension | Governor's role · Art 356 misuse · Fiscal federalism |

Mains themes and dimensions carry **links** to concept and entity nodes (evidence: cases, committees, reports, data, thinkers). Links are not a level.

### Rules
- Each level means the same thing in every subject.
- Branches stop where PYQs stop. Not every branch needs every level.
- Level 5 entities have no children and live in the `ent` registry. The map's L5 nodes are links to them.
- No 6th level. If one seems needed, split the Topic.

---

## 4. IDs

Format: `<map>.<subject-code>.<4-digit serial>`, for example `gsp.pol.0142` or `ent.plc.0412`.

- Assigned once and never reused. If a node is deleted, its ID is retired.
- The prefix records where the node was **created**. If a node later moves, it keeps its ID.
- Verbatim syllabus nodes also store the official number, e.g. `official_no: "9.4(b)"` for Anthropology. Aspirants can find nodes by that number.

Subject codes are fixed in §8.

---

## 5. Node fields

```yaml
- id: gsp.pol.0142            # permanent
  level: 3
  kind: topic                 # subject | area | topic | subtopic | entity | paper | syllabus_line | sub_line | theme | dimension
  label: Fundamental Rights (Part III)   # aspirant wording, ≤ 60 chars
  aliases: [FRs, Articles 12–35, Writs]
  syllabus_text: ""           # verbatim official text (Mains/optional nodes only)
  official_no: ""             # e.g. "2.3" for Anthropology
  description: ""             # 1–3 sentences
  home: gsp.pol.0100          # parent (exactly one)
  also_in: []                 # other places this node is linked from (§7)
  links: []                   # typed edges (§9)
  exam_tags: {}               # only overrides; see §10
  sources: []                 # e.g. upsc-cse-2025-notification, laxmikanth
  status: draft               # draft | approved
```

### Entity fields (`ent`)
```yaml
- id: ent.plc.0412
  entity_type: place          # see the type → ID-code table below
  label: Western Ghats
  aliases: [Sahyadri]
  home: gsp.map.0031          # one home in a map
  also_in: [gsp.geo.0210, gsp.env.0075, gsp.geo.0480]
  place:                      # only for entity_type: place
    place_type: mountain_range   # river | peak | pass | national_park | tiger_reserve | ramsar | strait | port | district | archaeological_site | conflict_zone | …
    lat: 13.0
    lon: 75.5
    country: IN
    state: [KA, KL, TN, GA, MH, GJ]
    district: []
  verified: false
```

Entity types and their ID codes (`ent.<code>.NNNN`, one file per type in `kg/ent/`):

| entity_type | code | entity_type | code |
|---|---|---|---|
| article (constitutional) | `arl` | concept | `con` |
| amendment | `amd` | person | `per` |
| case | `cas` | scheme / platform | `scm` |
| institution | `ins` | place | `plc` |
| committee / commission | `cmt` | report | `rep` |
| law (Act) | `law` | event | `evt` |
| schedule | `sch` | species | `spc` |
| site | `sit` | thinker | `thk` |

Entities are level 5. An entity's `home` must be a level-3 or level-4 node in a Prelims-style map. Entities inherit exam tags from their home.

---

## 6. Subjects

### GS Prelims (`gsp`): 15 subjects
| Code | Subject | Notes |
|---|---|---|
| `his` | History | Ancient, Medieval, Modern, Freedom Struggle, Post-Independence, World, Karnataka |
| `art` | Art & Culture | |
| `geo` | Geography | Concepts: physical, human, economic, India, world |
| `map` | Mapping | Built from the gazetteer (§7) |
| `pol` | Polity & Governance | |
| `eco` | Economy | |
| `env` | Environment & Ecology | Includes Disaster Management |
| `sci` | Science & Technology | Includes Defence technology |
| `irl` | International Relations | |
| `soc` | Society & Social Justice | |
| `sec` | Internal Security | |
| `gkn` | General Knowledge | Areas: Sports, Awards & Honours, Books & Authors, Firsts/Days/Themes, Organisations/HQs/Mottos |
| `cmp` | Computer Knowledge | |
| `qnt` | Quantitative Aptitude & Data Interpretation | |
| `rsn` | Reasoning & Mental Ability | |

- **Karnataka** is an Area inside each relevant subject (History of Karnataka, Karnataka Polity, …), not a subject.
- **Current Affairs** is not a subject. It is a view that collects items linked to topics across subjects.
- **Ethics** exists only in the Mains map (GS4).

### GS Mains (`gsm`): 5 papers
Essay · GS1 · GS2 · GS3 · GS4. Level 2 is the verbatim syllabus line. KAS Mains papers attach to the same themes through exam tags.

- Paper codes (IDs allow letters only): `ess` Essay, `one` GS1, `two` GS2, `thr` GS3, `fou` GS4. Files: `kg/gsm/essay.yaml`, `gs1.yaml` … `gs4.yaml`.
- Each syllabus line stores `official_no` (e.g. `GS2.15`) and its `syllabus_text`. The text comes from the PDF with split-word artefacts repaired (e.g. "th e" → "the"); all lines were checked against the rendered pages of the printed notification on 2026-11-24. Where the PDF text layer drops dashes (GS2.6 "Judiciary-Ministries", GS3.4, GS3.19, GS4.1), the printed page is followed.
- Themes link to Prelims topics with `rel: evidence_for`. Ethics (GS4) has no Prelims home, so its content lives in Mains themes and dimensions.
- KAS tags: a UPSC line gets `add: [kpsc.kas.mains.gsN]` where the KAS paper covers it. Karnataka-only themes use `set: [kpsc.kas.mains.gsN]`, so they do not show under UPSC.
- Labels are unique within the Mains map. A Mains theme may reuse the name of the Prelims topic it links to (e.g. "Land Reforms"), because the maps are shown separately.

### Anthropology (`ant`)
Paper-I and Paper-II. Level 2 and 2s are verbatim from the official UPSC CSE notification (§12).

### Teaching (`tch`), Languages (`lng`), EPFO (`epf`)
- Teaching starts from the current teaching graph (6 subjects, 104 nodes) converted to this schema.
- Languages: Kannada and English.
- EPFO: Labour Laws, Accounting, Auditing, Insurance, Social Security, Statistics.
- Subject codes. Teaching: `cdp` Child Development & Educational Psychology, `lrn` Learning, Cognition & Motivation,
  `inc` Inclusive Education, `ped` Pedagogy, Curriculum & Assessment, `ssp` Subject Pedagogies, `edp` Education Policies & Systems,
  `hed` Teaching & Research Aptitude (KSET/UGC-NET Paper 1). Languages: `kan` General Kannada, `eng` General English.
  EPFO: `lab`, `acc`, `aud`, `isr` (Insurance), `sse` (Social Security), `sta` (Applied Statistics).
- Reuse across streams: where a stream's syllabus covers a Prelims topic (e.g. UGC-NET Paper 1 reasoning, DI, ICT, environment;
  CSAT comprehension for General English; Kannada literature for General Kannada), the Prelims topic keeps its home and gets
  `also_in` to the stream's area plus the stream's exam tags. It is not copied.
- Exam groups for these streams in `exams.yaml`: `teaching_school`, `teaching_higher`, `karnataka_language`, `epfo_exams`,
  `civil_engineering_exams`.

### Civil Engineering (`civ`)
- Technical-paper subjects for AE/AEE (Civil) recruitment, built from the KPSC AE/AEE syllabus and the GATE CE syllabus.
- Subject codes: `mec` Engineering Mechanics & Strength of Materials, `str` Structural Analysis, `rcc` Concrete Structures,
  `stl` Steel Structures, `bmc` Building Materials & Construction, `gte` Geotechnical Engineering, `flu` Fluid Mechanics &
  Hydraulics, `wre` Water Resources Engineering, `env` Environmental Engineering, `trn` Transportation Engineering,
  `sur` Surveying, `cpm` Construction Management, Estimation & Costing, `mat` Engineering Mathematics.
- `civ.mat` is technical engineering mathematics (GATE Section 1) for engineering papers only. General maths, aptitude and
  CSAT questions never use it; they stay on `gsp.qnt` / `gsp.rsn`. Its tags come only from `civil_engineering_exams`.
- Exams: `kpsc.aee_civil` (AE/AEE technical paper) and `gate.ce` (GATE CE, English only).
- General ecology and environment topics keep their home in `gsp.env`; `civ.env` covers the engineering side (treatment,
  design and management).

---

## 7. Overlaps: one home, linked elsewhere

A node has exactly **one `home`** (its parent) and any number of **`also_in`** links. Pages show home children plus linked nodes, with "Also in: …".

### Home rules
| Kind of node | Home | Linked from |
|---|---|---|
| Physical features (river, peak, pass, strait) | Mapping | Geography (concept), Karnataka, Environment |
| Protected areas, Ramsar sites, hotspots | Mapping › Protected Areas | Environment |
| Historical / archaeological sites | History or Art & Culture | Mapping › Heritage Sites |
| Places in news | Mapping › Places in News | IR / relevant topic |
| Karnataka places | India home, listed under Karnataka. Karnataka-only places have a Karnataka home. | |
| Traditional sports & martial arts | Art & Culture | General Knowledge › Sports |
| Sports schemes & policy | Society › Schemes | Sports |
| Sports awards | GK › Sports › Awards | GK › Awards & Honours |
| Education policy & RTE | Society › Education | Teaching |
| Constitutional provisions used in Mains | Polity (Prelims map) | Mains themes as evidence |

---

## 8. Relations (edges)

```yaml
links:
  - {rel: led_to, to: gsp.his.0311}
```
Allowed `rel` values: `part_of`, `located_in`, `led_to`, `caused_by`, `preceded_by`, `succeeded_by`, `founded_by`, `built_by`, `ruled_by`, `influenced`, `governed_by`, `established_under`, `amended_by`, `judgment_on`, `example_of`, `evidence_for` (Mains → concept), `same_as` (cross-map equivalence).

---

## 9. Exam tags

- Controlled vocabulary in `kg/exams.yaml`, one ID per exam paper. Examples:
  `upsc.cse.pre.gs1`, `upsc.cse.pre.csat`, `upsc.cse.mains.gs2`, `upsc.cse.opt.anthropology`, `upsc.capf.p1`,
  `kpsc.kas.pre.p1`, `kpsc.kas.pre.p2`, `kpsc.kas.mains.gs1`, `kpsc.fda`, `kpsc.sda`,
  `ksp.psi.p2`, `ksp.pc`, `kea.vao`, `kea.gfgc_principal`, `ssc.cgl.ga`, `kset.p1`, `ugcnet.p1`, `kartet.p1`, `epfo.eo`.
- **Derived from syllabi.** Each official syllabus line is mapped to nodes. A node's tags are the exams whose syllabus lines reach it.
- **Inheritance with overrides.** Children inherit their parent's tags. `exam_tags` on a node lists only additions and removals.
- **Validated by PYQs.** A tag with no PYQ evidence over 15 years is flagged for review, not removed automatically.
- Unknown tag IDs fail the build.

---

## 10. Question tagging

Each question gets a list of tags instead of a single `node_id`:

| field | meaning |
|---|---|
| `question_id` | stable question ID |
| `node_id` | v3 node |
| `role` | `primary` (exactly 1) · `secondary` (0..n) · `entity` (0..n) |
| `angle` | why it was asked from this node, e.g. `location`, `biodiversity`, `history` |
| `statements` | which statements test this node, e.g. `1,3` (optional) |
| `confidence` | 0–1 from the AI tagger |
| `source` | `ai` · `human` |
| `verified` | true once reviewed |

### Choosing the primary
1. The topic that most of the question (most statements) tests.
2. If tied, the topic the question leads with ("With reference to…").
3. A statement clearly from another subject → add that subject as a secondary.

### How tags are used on the site
| Use | Primary | Secondary |
|---|---|---|
| Topic practice sets | ✔ | ✔ (shown with "Also tests: …") |
| Solved / accuracy status | per question, shared across topics | |
| "Core questions only" filter | ✔ | ✘ |
| Topic counts | shown as "412 (380 core + 32 shared)" | |
| Frequency analytics, PYQ trends | ✔ | ✘ |
| Exam-pattern mock tests | picked by primary | |
| Weak-area tracking | weighted more | weighted less |

---

## 11. Anthropology (verbatim)

- **Source:** official UPSC CSE notification, Section-III, Optional Subject Papers. Stored at `docs/sources/upsc-cse-syllabus.pdf`.
- L1 = Paper-I / Paper-II. L2 = numbered lines (1.1, 2.3, 9.4 …). L2s = (a), (b) … only where the official text has them.
- **Untitled units** (Paper-I units 1, 2, 9, 11) are grouped by number only: "Unit 1 (1.1–1.8)". No invented titles.
- **Official typos are kept as printed** ("Structural-functionlism", "transferring", "Complimentary Filiation", "L'evi - Strauss", "PTGs"). Correct forms go in `aliases` (Structural-functionalism, transferrin, Complementary Filiation, Lévi-Strauss, PVTGs).
- Checked against the printed page on 2026-11-24: "PreDarwinian", "HardyWeinberg", "magicoreligious" and "postHarappan" are printed that way, so they are kept as official typos with the correct forms in `aliases`. Split words seen only in the PDF text layer ("cultu re", "trib al") are not in the print and were joined.
- Each line gets a short navigation `label` taken from its own opening words, e.g. "2.3 Marriage".
- Implementation: paper codes `pon` (Paper I) and `ptw` (Paper II), files `kg/ant/paper1.yaml`, `paper2.yaml`. The "L2s" sub-line is stored as a **level-3 node of kind `sub_line`** (with its own `official_no`, e.g. "6(b)", and verbatim `syllabus_text`), because levels are numeric 1–4. Where a line has no sub-items, level 3 holds themes. Level 4 holds dimensions: thinkers, fossils and concepts, which have no Prelims home and so are not entities.
- Untitled units are not separate nodes; each line's description names its unit ("Part of Unit 9").
- Themes and dimensions under each line are our additions, and they link to entities (thinkers, fossils, tribes, PVTGs, laws).

The GS Mains syllabus lines (§6) use the same notification as their source.

---

## 12. Files

```
kg/
  SCHEMA.md                 this document
  exams.yaml                controlled exam-paper vocabulary
  gsp/<subject>.yaml        one file per GS Prelims subject
  gsm/<paper>.yaml          GS Mains papers
  ant/paper1.yaml, paper2.yaml
  tch/, lng/, epf/, civ/    other streams
  ent/<entity_type>.yaml    entity registry (places = gazetteer)
  tools/build.py            validate + generate (`--check` = validate only)
  review/<map>-<subject>.csv GENERATED review sheets
  retired.txt               retired IDs (never reused)
  frozen.txt                frozen IDs and official numbers (all maps)
  i18n/<lang>/              translation layer, one folder per language (§12a)
docs/sources/               official syllabus PDFs
src/data/kg/                GENERATED: JSON used by the site (never edited by hand)
src/data/kg/i18n/<lang>.json GENERATED: translations per language, with coverage
```

## 12a. Translations (multi-language)

Graph files are English only. Every other language lives in `kg/i18n/<lang>/`, keyed by node ID, so adding a
language never changes the graph or the schema.

**Languages follow the exam.** `kg/exams.yaml` lists the languages per exam body (`bodies`): central exams (UPSC,
SSC, banking, CTET, UGC-NET) are English + Hindi; Karnataka exams (KPSC, KEA, KSP, KARTET, GPSTR, HSTR) are
English + Kannada. An exam's body is the first part of its ID. A node **needs** a language when any exam in its
resolved `exam_tags` is offered in it; coverage is reported against needed nodes, so Kannada is not counted on
UPSC-only nodes nor Hindi on Karnataka-only ones. Most GS nodes are shared and need both. The build fails if an exam's
body is not listed, a body does not list `en` first, or a listed language has no `kg/i18n/<lang>/language.yaml`.
It writes `src/data/kg/exams.json` (exams with their languages) for the site; `src/lib/languages.ts` reads it.
Language papers (General Kannada, General English) are written in that language and are not translated.
The same rule applies outside the graph: current affairs pieces and knowledge base pages have one row per language
(`lang` in `ca_items`, `ca_mcqs`, `kb_pages`), English first, each translation recording the English version it came
from (`translated_from`).

```
kg/i18n/kn/
  language.yaml   code, name, native_name, script, fallback (en)
  glossary.yaml   approved core terms; every label must use them consistently
  rules.yaml      pattern rules (Article {n} → ವಿಧಿ {n}, ordinals, regnal numbers)
  <map>.yaml      {lang: kn, entries: {<node id>: {label, aliases, description?, status, method, source}}}
```

- `status`: `machine` (not yet checked) or `reviewed`. `method`: `rule`, `original` (name that is native to the
  language, e.g. Karnataka schemes), `wikidata`, `glossary`, `draft` (model draft using the glossary) or `manual`.
- `source` stores the English label that was translated. If the English label later changes, the build marks the
  entry **stale** in the output and in `kg/review/i18n-<lang>.csv`.
- The build fails on an entry for a missing node, an unknown field, status or method, or an empty label.
- Output: `src/data/kg/i18n/<lang>.json` with coverage (translated, reviewed, stale). The site shows the English
  label wherever a translation is missing, so a language can go live subject by subject.
- Only navigation text is translated (labels, aliases, short descriptions). Official syllabus text stays as printed.
- Fill order per language: Wikidata names and pattern rules (scripted), original native names, then glossary-bound
  drafts by subject, each spot-checked on a sample before its entries are marked `reviewed`.

---

## 13. Validation (the build fails if any rule breaks)

- Duplicate or malformed IDs; reuse of a retired ID.
- A node without exactly one `home`, or a `home` at the wrong level.
- `also_in` or `links` pointing to a missing node; unknown `rel`.
- Unknown exam tag.
- `label` empty or over 60 characters.
- A verbatim `syllabus_text` that differs from the stored official text.
- A frozen id (listed in `kg/frozen.txt`) that is missing and not retired, or whose `official_no` changed. The Mains (`gsm`) and Anthropology (`ant`) maps were frozen and approved on 2026-11-24; they are edited by hand from then on. All other maps (`gsp`, `tch`, `lng`, `epf`) and the entity base (`ent`) were frozen on 2026-11-25 (graph v1, 6,081 nodes): new nodes may be added and labels/descriptions improved, but no frozen id may be removed or renumbered — retire it instead.
- Level rules broken (e.g. an entity with children, a 6th level).
- Warnings (not failures): missing description, missing Kannada label, a tag without PYQ evidence.

---

## 14. Rollout

1. **Approve this schema.**
2. **Build locally, subject by subject.** Polity first, then the other 14 GS subjects, Mains, Anthropology, Teaching, Languages, EPFO, and the gazetteer. Each subject is reviewed in a sheet before it is marked `approved`.
3. **Re-tag all questions** (30,000+) against v3:
   - Pilot on Polity (~3,200 questions) with a hand-checked set of ~300 to measure accuracy and cost.
   - AI tags; old tags (read from the git tag `old-graph-final`) are used only as a cross-check.
   - Review queue: low confidence, disagreements with old tags, and a random sample of the rest.
   - Secondary tags across subjects run once, after all subjects exist.
4. **Update local files:**
   - Site code reads `src/data/kg/`.
   - Question files carry v3 tags.
   - Remove the old graph: old JSON + 5 copies, `knowledge_graph*.md`, old tags in 313 question files, 79 old-graph scripts, 10 old SQL files, `kg_review/`, `/api/seed`.
   - The build must find zero old node IDs anywhere before removal is committed.
5. **Supabase last:**
   - New tables for nodes, links and question tags.
   - Write access only through the service-role key.
   - Drop `knowledge_nodes`, `knowledge_graph_meta` and the old `node_id` columns.
   - You run the migration.

---

## 15. Open items

- ~~Location of the official UPSC PDF~~: done. Saved as `docs/sources/upsc-cse-syllabus.pdf`.
- ~~KAS Mains syllabus~~: decided. The source is `docs/sources/kpsc-kas-mains-syllabus-2021.txt`, the syllabus text extracted from the NammaKPSC reproduction (2021) with coaching headers and advice removed. It is the KAS Mains source by the owner's decision (2026-11-23). If an official KPSC notification is obtained later, it replaces this file and any differences are reviewed.
- Whether the old-vs-new tag comparison is kept as a CSV after retagging (default: deleted, recoverable from git).
- Mains PYQs (GS1–4, Essay, Anthropology) are not in the data yet; collecting them comes after the Prelims re-tag.
