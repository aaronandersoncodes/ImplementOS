import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from implementos import compare, database, ingest, load, profile, record, render, snapshot, validate


class ThreadTests(unittest.TestCase):
    def setUp(self):
        self.db = database(":memory:")
        self.addCleanup(self.db.close)
        self.turns = load("examples/turns.json")
        self.d = load("examples/draft.json")
        self.r = self.d["requirements"][0]
        self.t = self.d["test_scenarios"][0]

    def check(self):
        return validate(self.turns, self.d)

    def save(self):
        return ingest(self.db, self.turns, self.d)

    def test_recomputes_verdict(self):
        self.r["quote_check"] = "missing"
        self.check()
        self.assertEqual(self.r["quote_check"], "exact")

    def test_misattribution(self):
        self.r["quote"]["speaker"] = "Sam"
        with self.assertRaisesRegex(ValueError, "missing quote"):
            self.save()
        self.assertEqual(self.db.execute("SELECT count(*) FROM packets").fetchone()[0], 0)

    def test_one_word_change(self):
        self.r["quote"]["text"] = self.r["quote"]["text"].replace("over", "below")
        with self.assertRaisesRegex(ValueError, "close quote"):
            self.check()

    def test_wrong_time(self):
        self.r["quote"]["timestamp"] = "00:10"
        with self.assertRaisesRegex(ValueError, "missing quote"):
            self.check()

    def test_duplicate_id(self):
        self.t["id"] = "TS-002"
        with self.assertRaisesRegex(ValueError, "duplicate"):
            self.check()

    def test_no_dangling_refs(self):
        self.t["config_ids"] = ["CFG-999"]
        with self.assertRaisesRegex(ValueError, "broken link"):
            self.check()

    def test_consistent_test_links(self):
        self.t["requirement_ids"] = ["REQ-002"]
        with self.assertRaisesRegex(ValueError, "inconsistent"):
            self.check()

    def test_missing_config_coverage(self):
        self.t["config_ids"] = []
        with self.assertRaisesRegex(ValueError, "untested configuration"):
            self.check()

    def test_missing_must_coverage(self):
        self.d["test_scenarios"].pop(0)
        self.d["config_changes"].pop(0)
        with self.assertRaisesRegex(ValueError, "untested must"):
            self.check()

    def test_fake_result(self):
        self.t["status"] = "pass"
        with self.assertRaisesRegex(ValueError, "model test"):
            self.check()

    def test_fake_promotion(self):
        self.d["config_changes"][0]["status"] = "promoted"
        with self.assertRaisesRegex(ValueError, "config state"):
            self.check()

    def test_duplicate_meeting(self):
        self.save()
        with self.assertRaisesRegex(ValueError, "already imported"):
            self.save()

    def test_append(self):
        self.save()
        self.turns[0]["text"] += " This is a follow-up."
        second = snapshot(self.db, self.save())
        self.assertEqual(second["meeting"]["id"], "M-002")
        self.assertEqual(second["requirements"][0]["id"], "REQ-004")
        self.assertEqual(second["dependencies"][0]["blocks"], ["CFG-005"])
        self.assertIn("REQ-004", second["to_be_mermaid"])
        self.assertIn("REQ-001", render(snapshot(self.db, "M-001")))

    def test_reviews_and_retry(self):
        m = self.save()
        def add(action, target, who):
            record(self.db, m, action, target, who, "synthetic example")
        with self.assertRaisesRegex(ValueError, "review"):
            add("pass", "TS-001", "Maya")
        add("customer", m, "Maya")
        with self.assertRaisesRegex(ValueError, "distinct"):
            add("specialist", m, "maya")
        add("specialist", m, "Lee")
        with self.assertRaisesRegex(ValueError, "blocker"):
            add("pass", "TS-002", "Sam")
        with self.assertRaisesRegex(ValueError, "owner"):
            add("done", "B-001", "Maya")
        add("done", "B-001", "Sam")
        add("fail", "TS-002", "Sam")
        add("pass", "TS-002", "Sam")
        d = snapshot(self.db, m)
        self.assertEqual(d["test_scenarios"][1]["status"], "pass")
        self.assertEqual(d["history"][-2]["action"], "fail")

    def test_money(self):
        d = snapshot(self.db, self.save())
        def run(name):
            return compare(d, "REQ-003", "examples/source.csv", f"examples/{name}.csv")
        self.assertTrue(run("target")["matched"])
        bad = run("wrong")
        self.assertEqual(bad["source"], bad["target"])
        self.assertFalse(bad["matched"])
        self.assertEqual(bad["amount_mismatch"], ["A", "B"])

    def test_duplicate_and_invalid_rows(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "bad.csv"
            path.write_text("purchase_id,amount_usd\nA,1\nA,1\n,0\nB,0.005\nC,NaN\n")
            self.assertEqual(len(profile(path)[1]["errors"]), 4)

    def test_no_model_catalog_omission(self):
        self.d["integrations"] = []
        with self.assertRaisesRegex(ValueError, "missing integration"):
            self.check()

    def test_impact_preview(self):
        from implementos import impact
        m = self.save()
        d = snapshot(self.db, m)
        refs = impact(d, "REQ-001", "Raise threshold to 75000")["direct_links"]
        self.assertEqual([c["id"] for c in refs["config_changes"]], ["CFG-001"])
        self.assertEqual([t["id"] for t in refs["test_scenarios"]], ["TS-001"])
        self.assertFalse(refs["integrations"])
        self.assertEqual(d, snapshot(self.db, m))
        with self.assertRaises(ValueError):
            impact(d, "REQ-999", "unknown")

    def test_proposal_preserves_accepted_evidence(self):
        from implementos import propose, proposals
        mid = self.save()
        before = snapshot(self.db, mid)
        c = load("examples/change.json")
        first = propose(self.db, mid, "REQ-001", c)
        self.assertEqual(first["revalidate"], ["TS-001"])
        self.assertEqual(first["review_configs"], ["CFG-001"])
        after = snapshot(self.db, mid)
        for k in ("requirements", "reviews", "test_scenarios", "config_changes"):
            self.assertEqual(before[k], after[k])
        with self.assertRaisesRegex(ValueError, "stale"):
            propose(self.db, mid, "REQ-001", c)
        c.update(parent=first["id"], source_id="follow-up-02")
        second = propose(self.db, mid, "REQ-001", c)
        self.assertEqual(second["id"], "REQ-001-P002")
        self.assertEqual(proposals(self.db, mid, "REQ-001")[0]["request"]["parent"], "REQ-001")

    def test_reject_changed_quote(self):
        from implementos import propose, proposals
        mid = self.save()
        c = load("examples/change.json")
        c["quote"]["text"] = c["quote"]["text"].replace("75", "85")
        with self.assertRaisesRegex(ValueError, "exact quote"):
            propose(self.db, mid, "REQ-001", c)
        self.assertEqual(proposals(self.db, mid, "REQ-001"), [])

    def test_visibility_limit(self):
        # Exact evidence is NOT proof that the interpretation is correct.
        self.r["statement"] = "All purchases require three approvals."
        self.check()
        self.assertIn("three approvals", render(snapshot(self.db, self.save())))
