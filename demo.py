"""Run without writing a customer database. Only synthetic fixtures."""
from contextlib import closing
from pathlib import Path
from implementos import database, ingest, load, render, snapshot, compare, validate, propose
import json


def demo():
    turns = load("examples/turns.json")
    bad = load("examples/draft.json")
    bad["requirements"][0]["quote"]["text"] = turns[1]["text"].replace("over", "under")
    try:
        validate(turns, bad)
    except ValueError as e:
        if "close quote" not in str(e):
            raise
        print("1. Altered quote blocked:", e)
    else:
        raise RuntimeError("Altered quote accepted")
    with closing(database(":memory:")) as db:
        mid = ingest(db, turns, load("examples/draft.json"))
        d = snapshot(db, mid)
        out = Path("local/demo")
        out.mkdir(parents=True, exist_ok=True)
        candidate = propose(db, mid, "REQ-001", load("examples/change.json"))
        (out/"packet.md").write_text(render(snapshot(db, mid)), encoding="utf-8")
        (out/"proposal.json").write_text(json.dumps(candidate, indent=2), encoding="utf-8")
        print("2. Validated draft, not approved. Read local/demo/packet.md")
        for name, expected in [("wrong", False), ("target", True)]:
            r = compare(d, "REQ-003", "examples/source.csv", f"examples/{name}.csv")
            if r["matched"] != expected:
                raise RuntimeError("Unexpected reconciliation outcome")
            print(f"3. {name}.csv | total {r['target']['valid_total_usd']} | "
                  f"matched={r['matched']} | changed IDs={r['amount_mismatch']}")
        print("4.", candidate["id"], candidate["status"], "| review", candidate["review_configs"],
              "| retest", candidate["revalidate"], "| see local/demo/proposal.json")


if __name__ == "__main__":
    demo()
