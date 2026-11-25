"""Tests for pipelines.checks.writeup. Run: python -m unittest discover -s pipelines/tests -t ."""
import copy
import unittest

from pipelines.checks.writeup import check
from pipelines.common.graph import Graph

G = Graph()
TOPIC = next(n["id"] for n in G.subject_topics("eco"))
TOPIC2 = G.subject_topics("eco")[1]["id"]
LINE = next(l["id"] for l in G.mains_lines() if l["id"].startswith("gsm.thr."))

# A made-up release, used only as test input.
SOURCE = """The Union Cabinet chaired by the Prime Minister today approved the Coastal Cold Chain Scheme with an
outlay of Rs 4,250 crore for the period 2026-27 to 2030-31. The scheme will set up 180 integrated cold storage
units in coastal districts to reduce post-harvest losses of fish and horticulture produce. Implementation will be
through the Ministry of Food Processing Industries, with 60 per cent central assistance for units run by farmer
producer organisations. The scheme is expected to create about 25,000 jobs and to cut post-harvest losses by a
third in the covered districts."""

GOOD = {
    "story_id": "2026-11-25-test0001",
    "headline": "Cabinet clears Rs 4,250 crore Coastal Cold Chain Scheme",
    "digest": ("The Union Cabinet has cleared a new Coastal Cold Chain Scheme worth Rs 4,250 crore, to run from "
               "2026-27 to 2030-31. Its aim is to cut the losses that fishers and fruit and vegetable growers in "
               "coastal districts suffer after harvest, when produce spoils for want of storage. Under the plan, "
               "180 integrated cold storage units will be built across those districts. The Ministry of Food "
               "Processing Industries will implement it. Units run by farmer producer organisations get 60 per cent "
               "of their cost from the Centre, which tilts the benefit towards collectives rather than large "
               "traders. The government expects around 25,000 jobs and a one-third drop in post-harvest losses where "
               "the units come up. For exam purposes, link it to food processing, cold chain infrastructure, "
               "the blue economy and doubling farmer incomes, and note the outlay, unit count and the "
               "central share for producer groups."),
    "why_it_matters": "Post-harvest loss is a recurring theme in GS3 agriculture questions; this is a new scheme with numbers worth remembering.",
    "background": "",
    "background_nodes": [],
    "claims": [
        {"text": "Outlay of Rs 4,250 crore", "quote": "with an outlay of Rs 4,250 crore"},
        {"text": "180 cold storage units", "quote": "set up 180 integrated cold storage units in coastal districts"},
    ],
    "mcqs": [{
        "stem": "With reference to the Coastal Cold Chain Scheme, consider the following statements:",
        "options": ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"],
        "answer": 2,
        "explanation": "It is run by the Ministry of Food Processing Industries and gives 60 per cent central assistance to FPO units.",
        "proof_quote": "with 60 per cent central assistance for units run by farmer producer organisations",
    }],
    "mains_angles": [{"line": LINE, "points": ["Cold chain gaps drive post-harvest loss", "FPO-led units spread gains to small producers"]}],
    "tags": {"primary": TOPIC, "secondary": [TOPIC2]},
    "exams": ["upsc", "kas"],
    "fact_changes": [],
}


class ChecksTest(unittest.TestCase):
    def run_check(self, w):
        return check(w, SOURCE, G)

    def assertCaught(self, w, fragment):
        r = self.run_check(w)
        self.assertFalse(r.ok, f"expected an error containing {fragment!r}")
        self.assertTrue(any(fragment in e for e in r.errors), r.errors)

    def test_good_passes(self):
        r = self.run_check(GOOD)
        self.assertTrue(r.ok, r.errors)

    def test_invented_number(self):
        w = copy.deepcopy(GOOD)
        w["digest"] = w["digest"].replace("180 integrated", "250 integrated")
        self.assertCaught(w, "number 250")

    def test_quote_not_in_source(self):
        w = copy.deepcopy(GOOD)
        w["claims"][0]["quote"] = "with an outlay of Rs 5,000 crore approved today"
        self.assertCaught(w, "claim 1 quote not found")

    def test_mcq_wrong_shape(self):
        w = copy.deepcopy(GOOD)
        w["mcqs"][0]["options"] = ["1 only", "2 only", "1 only"]
        self.assertCaught(w, "exactly 4")
        w["mcqs"][0]["options"] = ["1 only", "2 only", "1 Only", "Neither"]
        self.assertCaught(w, "duplicate options")

    def test_mcq_proof_required(self):
        w = copy.deepcopy(GOOD)
        w["mcqs"][0]["proof_quote"] = "central assistance is 75 per cent"
        self.assertCaught(w, "proof quote")

    def test_bad_tags(self):
        w = copy.deepcopy(GOOD)
        w["tags"]["primary"] = "gsp.eco.9999"
        self.assertCaught(w, "primary tag")
        w = copy.deepcopy(GOOD)
        w["tags"]["primary"] = "gsp.eco.0001"          # a subject root, not a topic
        self.assertCaught(w, "level 3-4")
        w = copy.deepcopy(GOOD)
        w["mains_angles"][0]["line"] = TOPIC            # a topic is not a Mains line
        self.assertCaught(w, "syllabus line")

    def test_copied_text(self):
        w = copy.deepcopy(GOOD)
        w["digest"] += (" The scheme will set up 180 integrated cold storage units in coastal districts to reduce "
                        "post-harvest losses of fish.")
        self.assertCaught(w, "copies")

    def test_background_needs_graph_nodes(self):
        w = copy.deepcopy(GOOD)
        w["background"] = "Cold chains were first promoted under an earlier scheme."
        self.assertCaught(w, "background_nodes")

    def test_background_numbers_from_graph_allowed(self):
        w = copy.deepcopy(GOOD)
        node = next(nid for nid, n in G.nodes.items()
                    if nid.startswith("gsp.eco.") and any(ch.isdigit() for ch in n["description"]))
        num = next(t for t in G.description(node).replace(",", "").split() if t.strip(".;:()%").isdigit()).strip(".;:()%")
        w["background"] = f"Background figure from the graph: {num}."
        w["background_nodes"] = [node]
        r = self.run_check(w)
        self.assertFalse(any(f"number {num}" in e for e in r.errors), r.errors)

    def test_digest_length(self):
        w = copy.deepcopy(GOOD)
        w["digest"] = "Cabinet approved a cold chain scheme for coastal districts."
        self.assertCaught(w, "digest is")

    def test_fact_change_needs_quote(self):
        w = copy.deepcopy(GOOD)
        w["fact_changes"] = [{"node": TOPIC, "fact": "Central share for FPO units", "old": "", "new": "60%",
                              "quote": "central share raised to 75 per cent"}]
        self.assertCaught(w, "fact change 1")


if __name__ == "__main__":
    unittest.main()
