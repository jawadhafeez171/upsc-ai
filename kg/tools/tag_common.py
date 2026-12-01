"""Shared helpers for question tagging (kg/tagging/). See kg/tagging/README.md."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "src" / "data"
GRAPH = DATA / "kg"
TAGGING = ROOT / "kg" / "tagging"
BATCHES = TAGGING / "batches"
RESULTS = TAGGING / "results"
CATALOG = TAGGING / "catalog"
REVIEW = ROOT / "kg" / "review"

# Exam ID (kg/exams.yaml) per question folder / file pattern. Extend as folders are added.
FOLDER_EXAM = [
    (re.compile(r"^upsc_pyq/csat/"), "upsc.cse.pre.csat"),
    (re.compile(r"^upsc_pyq/[^/]+\.json$"), "upsc.cse.pre.gs1"),
    (re.compile(r"^kpsc kas/kas_[^/]*p1_[^/]*\.json$"), "kpsc.kas.pre.p1"),
    (re.compile(r"^kpsc kas/kas_[^/]*p2_[^/]*\.json$"), "kpsc.kas.pre.p2"),
    (re.compile(r"^pc/(?!knowledge_graph)[^/]+\.json$"), "ksp.pc"),
    (re.compile(r"^psi/[^/]*paper-2[^/]*\.json$"), "ksp.psi.p2"),
    (re.compile(r"^psi/[^/]*paper-1[^/]*\.json$"), "ksp.psi.p1"),
    (re.compile(r"^Engineering/[^/]*aee[^/]*\.json$"), "kpsc.aee_civil"),
    (re.compile(r"^upsc_capf/CAPF_[^/]*\.json$"), "upsc.capf.p1"),
    (re.compile(r"^epfo/epfo-all-papers\.json$"), "upsc.epfo.apfc"),  # mixed EO/AO + APFC; both use maps [gsp, epf]
    # KEA folder: files are named R<round>-S<session>_<exam>...; mapped by round/exam name.
    (re.compile(r"^kea/R01-"), "kea.legislature"),
    (re.compile(r"^kea/R02-"), "kea.fda_sda"),
    (re.compile(r"^kea/R03-"), "kea.group_ab"),
    (re.compile(r"^kea/R0[45]-"), "ksp.pc"),
    (re.compile(r"^kea/R06-|^kea/R17-S4_|^kea/R23-S[12]_"), "kea.ae_je_gk"),
    (re.compile(r"^kea/R07-|^kea/R17-S2_|^kea/R18-"), "kea.transport"),
    (re.compile(r"^kea/R08-"), "kea.rfo"),
    (re.compile(r"^kea/R09-|^kea/R17-S3_|^kea/R22-"), "kea.group_c"),
    (re.compile(r"^kea/R1[0-6]-"), "kea.coaching_entrance"),
    (re.compile(r"^kea/R17-S1_|^kea/R2[34]-|^kea/R27-S[12]_"), "kea.fda_sda"),
    (re.compile(r"^kea/R19-"), "kea.vao"),
    (re.compile(r"^kea/R20-"), "ksp.psi.p2"),
    (re.compile(r"^kea/R21-"), "kea.kset.p1"),
    (re.compile(r"^kea/R26-"), "kea.gfgc_principal"),
    (re.compile(r"^kea/R27-S3_"), "kea.welfare_officer"),
]

# Old graph root subject -> new subject codes (map.subject or map) that count as "the same subject".
OLD_SUBJECT_EQUIV = {
    "history": {"gsp.his", "gsp.art"},
    "art_culture_heritage": {"gsp.art", "gsp.his"},
    "geography_earth_systems": {"gsp.geo", "gsp.map", "gsp.env"},
    "indian_society_social_justice": {"gsp.soc"},
    "indian_polity_constitution_governance": {"gsp.pol"},
    "international_relations_global_institutions": {"gsp.irl"},
    "indian_economy_development": {"gsp.eco"},
    "environment_ecology_disaster_management": {"gsp.env", "gsp.geo"},
    "science_technology_defence": {"gsp.sci", "gsp.cmp", "gsp.sec"},
    "internal_security": {"gsp.sec"},
    "ethics_integrity_aptitude": {"gsm"},
    "general_mental_ability_quantitative_aptitude_comprehension": {"gsp.qnt", "gsp.rsn", "lng.eng"},
    "educational_psychology_child_development_teaching_pedagogy": {"tch"},
    "language_proficiency_grammar_communication": {"lng"},
    "industrial_relations_and_labour_laws": {"epf"},
    "general_accounting_principles": {"epf"},
    "auditing": {"epf"},
    "insurance": {"epf"},
    "social_security_in_india": {"epf"},
    "applied_statistics": {"epf", "gsp.qnt"},
    "communication_paper": {"lng", "gsp.cmp"},
    "sports": {"gsp.gkn"},
    "general_knowledge_miscellaneous": {"gsp.gkn"},
}

ROLES = {"primary", "secondary", "entity"}


def load_graph():
    """All nodes from the built graph, {id: node}."""
    nodes = {}
    for f in sorted(GRAPH.glob("*.json")):
        if f.name == "exams.json":
            continue
        nodes.update(json.loads(f.read_text(encoding="utf-8"))["nodes"])
    return nodes


def load_old_graph():
    return json.loads((DATA / "knowledge_graph.json").read_text(encoding="utf-8"))["nodes"]


def subject_of(nid):
    """'gsp.eco.0027' -> 'gsp.eco'; maps without subjects in their IDs keep the map code."""
    parts = nid.split(".")
    return ".".join(parts[:2]) if len(parts) >= 3 else parts[0]


def exam_for(rel):
    for pat, exam in FOLDER_EXAM:
        if pat.search(rel):
            return exam
    raise SystemExit(f"no exam mapping for {rel}: add it to FOLDER_EXAM in kg/tools/tag_common.py")


def read_questions(path):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    return d if isinstance(d, list) else d.get("questions", [])


def question_keys(rel, questions):
    """Stable key per question: <file>#<question_number>, or #i<index> when numbers are missing or repeat."""
    nums = [q.get("question_number") for q in questions]
    unique = all(n not in (None, "") for n in nums) and len({str(n) for n in nums}) == len(nums)
    return [f"{rel}#{n}" if unique else f"{rel}#i{i}" for i, n in enumerate(nums)]


def slug_for(rel):
    return re.sub(r"[^A-Za-z0-9]+", "-", rel.removesuffix(".json")).strip("-")
