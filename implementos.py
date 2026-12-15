"""ImplementOS local handoff packets. No network or production adapter."""
import argparse
from copy import deepcopy
import csv
import hashlib
import json
import re
import sqlite3
import sys
from contextlib import closing
from decimal import Decimal
from pathlib import Path

from contract import fields, load, require, validate, verify

GROUPS = {"meeting": "M", "requirements": "REQ", "config_changes": "CFG",
          "test_scenarios": "TS", "dependencies": "B"}


def database(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.executescript("""
    CREATE TABLE IF NOT EXISTS packets(
      id TEXT PRIMARY KEY, fingerprint TEXT UNIQUE, packet TEXT, source TEXT,
      created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS events(
      seq INTEGER PRIMARY KEY, meeting TEXT, target TEXT, action TEXT, actor TEXT,
      note TEXT, refs TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS proposals(
      seq INTEGER PRIMARY KEY AUTOINCREMENT, meeting TEXT, rid TEXT, parent TEXT,
      body TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(meeting,rid,parent));
    """)
    db.row_factory = sqlite3.Row
    return db


def log(db, mid, target, action, actor, note, refs):
    db.execute("INSERT INTO events(meeting,target,action,actor,note,refs) VALUES(?,?,?,?,?,?)",
               (mid, target, action, actor, note, ", ".join(refs)))


def ingest(db, turns, draft):
    d = validate(turns, deepcopy(draft))
    digest = hashlib.sha256(json.dumps(turns, sort_keys=True).encode()).hexdigest()
    with db:
        db.execute("BEGIN IMMEDIATE")
        require(not db.execute("SELECT 1 FROM packets WHERE fingerprint=?", (digest,)).fetchone(),
                "transcript already imported; preserve the existing packet")
        counts = dict.fromkeys(GROUPS, 0)
        for row in db.execute("SELECT packet FROM packets"):
            previous = json.loads(row[0])
            for k in counts:
                counts[k] += 1 if k == "meeting" else len(previous[k])
        ids = {}
        for key, prefix in GROUPS.items():
            for i, obj in enumerate([d[key]] if key == "meeting" else d[key], counts[key]+1):
                ids[obj["id"]] = f"{prefix}-{i:03d}"
        for group in [*GROUPS, "changes", "decisions", "open_questions", "integrations"]:
            for obj in [d[group]] if group == "meeting" else d[group]:
                if group in GROUPS:
                    obj["id"] = ids[obj["id"]]
                if group == "requirements":
                    obj["meeting"] = ids[obj["meeting"]]
                for field in ("blocks", "related", "config_ids", "requirement_ids"):
                    if field in obj:
                        obj[field] = [ids[x] for x in obj[field]]
        for key in ("as_is_mermaid", "to_be_mermaid"):
            d[key] = re.sub(r"\bREQ-\d+\b", lambda x: ids[x.group()], d[key])
        m = d["meeting"]
        mid = m["id"]
        m["requirement_ids"] = [r["id"] for r in d["requirements"]]
        m.update(as_is_map=d["as_is_mermaid"], to_be_map=d["to_be_mermaid"],
                 decisions=d["decisions"], open_questions=d["open_questions"])
        d["workflow"] = dict(id=d["requirements"][0]["workflow"], name=m["workflow"], stage="discovered")
        db.execute("INSERT INTO packets(id,fingerprint,packet,source) VALUES(?,?,?,?)",
                   (mid, digest, json.dumps(d), json.dumps(turns)))
        log(db, mid, mid, "import", "validator", digest, m["requirement_ids"])
    return mid


def snapshot(db, mid):
    row = db.execute("SELECT packet FROM packets WHERE id=?", (mid,)).fetchone()
    require(row, "unknown meeting")
    d = json.loads(row[0])
    d["history"] = [dict(x) for x in db.execute("SELECT * FROM events WHERE meeting=? ORDER BY seq", (mid,))]
    d["reviews"] = {}
    for e in d["history"][1:]:
        if e["action"] in ("customer", "specialist"):
            d["reviews"][e["action"]] = e["actor"]
        for obj in d["test_scenarios"] + d["dependencies"]:
            if obj["id"] == e["target"]:
                obj.update(status=e["action"], note=e["note"])
    return d


def record(db, mid, action, target, actor, note):
    require(actor.strip() and note.strip(), "named actor and note required")
    with db:
        db.execute("BEGIN IMMEDIATE")
        d = snapshot(db, mid)
        if action in ("customer", "specialist"):
            require(target == mid and actor.casefold().strip() not in
                    [a.casefold().strip() for a in d["reviews"].values()], "distinct design reviewers required")
            require(action not in d["reviews"], "already reviewed")
            refs = d["meeting"]["requirement_ids"]
        else:
            group = "dependencies" if action == "done" else "test_scenarios"
            item = next((i for i in d[group] if i["id"] == target), None)
            require(item and actor == item.get("owner", item.get("assigned_to")), "wrong target or owner")
            if action == "done":
                require(item["status"] == "open", "already closed")
            else:
                require(action in ("pass", "fail") and len(d["reviews"]) == 2, "design review required")
                for b in d["dependencies"]:
                    require(b["status"] == "done" or not set(b["blocks"]) & {target, *item["config_ids"]},
                            "resolve related blocker first")
            refs = item["requirement_ids"]
        log(db, mid, target, action, actor, note, refs)


def money(cents):
    return f"{cents // 100}.{cents % 100:02d}"


def profile(path):
    rows, errors, count = {}, [], 0
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        require(reader.fieldnames == ["purchase_id", "amount_usd"], "expected purchase_id,amount_usd")
        for n, row in enumerate(reader, 2):
            count += 1
            key, amount = row["purchase_id"], row["amount_usd"]
            if None in row or not key or not key.strip() or not re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,2})?", amount or ""):
                errors.append(f"row {n}: missing ID or invalid row/amount")
            elif key in rows:
                errors.append(f"row {n}: duplicate ID {key}")
            else:
                rows[key] = int(Decimal(amount)*100)
    if not rows:
        errors.append("empty export")
    return rows, dict(records=count, errors=errors, valid_total_usd=money(sum(rows.values())))


def compare(d, rid, source, target):
    require(any(r["id"] == rid and r["type"] == "migration" for r in d["requirements"]), "migration ID required")
    a, left = profile(source)
    b, right = profile(target)
    mismatch = sorted(k for k in a.keys() & b.keys() if a[k] != b[k])
    return dict(requirement_ids=[rid], source=left, target=right, missing=sorted(a.keys()-b.keys()),
                unexpected=sorted(b.keys()-a.keys()), amount_mismatch=mismatch,
                matched=a == b and not left["errors"] and not right["errors"])


def render(d):
    m = d["meeting"]
    passed = sum(t["status"] == "pass" for t in d["test_scenarios"])
    lines = [f"# {m['id']} | {m['title']}", "", m["held_on"], "", m["summary"], "",
             f"Design reviews: {len(d['reviews'])}/2 · UAT passed: {passed}/{len(d['test_scenarios'])}",
             "", "Draft evidence only. No platform changes, production approval or cutover.", ""]
    for title, key in [("Current", "as_is_mermaid"), ("Proposed", "to_be_mermaid")]:
        lines += ["## " + title, "", "~~~mermaid", d[key], "~~~", ""]
    lines += ["## Requirement thread", ""]
    for r in d["requirements"]:
        q, rid = r["quote"], r["id"]
        lines += [f"### {rid} | {r['title']}", "", f"{r['priority']} · {r['owner']} · {r['type']}", "",
                  r["statement"], "", f"> {q['speaker']} at {q['timestamp']} (exact): {q['text']}", ""]
        for c in d["changes"]:
            if rid in c["requirement_ids"]:
                lines += [f"- Design: {c['from']} → {c['to']}"]
        for c in d["config_changes"]:
            if rid in c["requirement_ids"]:
                lines += [f"- {c['id']} · proposed · {c['detail']} Review: {c['needs_approval_from']}"]
        for t in d["test_scenarios"]:
            if rid in t["requirement_ids"]:
                lines += [f"- {t['id']} · {t['assigned_to']} · {t['status']} · {', '.join(t['config_ids'])}",
                          "  - " + " → ".join(t["steps"]), "  - Expected: " + t["expected"]]
        lines += [""]
    for key in ("decisions", "open_questions", "integrations", "dependencies", "history"):
        lines += ["## " + key.replace("_", " ").title(), ""]
        for row in d[key]:
            lines += ["- " + " · ".join(f"{k}: {v}" for k,v in row.items() if k != "seq")]
        lines += [""]
    return "\n".join(lines)


def impact(d, rid, proposal):
    """Show direct links, never change evidence or infer an approval."""
    r = next((r for r in d["requirements"] if r["id"] == rid), None)
    require(r and proposal.strip(), "known requirement and nonempty proposal required")
    affected = {key: [row for row in d[key] if rid in row.get("requirement_ids", row.get("related", []))]
                for key in ("changes", "decisions", "open_questions", "config_changes",
                            "test_scenarios", "dependencies", "integrations")}
    return dict(meeting=d["meeting"]["id"], requirement=rid, original=r["quote"],
                proposed=proposal, status="preview only; review and retest required",
                direct_links=affected)


def proposals(db, mid, rid):
    rows = db.execute("SELECT body FROM proposals WHERE meeting=? AND rid=? ORDER BY seq",
                      (mid, rid))
    return [json.loads(row[0]) for row in rows]


def propose(db, mid, rid, request):
    fields(request, "parent source_id statement")
    turn = request.get("turn")
    fields(turn, "timestamp speaker text")
    quote = request.get("quote")
    require(verify({(turn["speaker"], turn["timestamp"]): turn["text"]}, quote) == "exact",
            "change needs an exact quote")
    with db:
        db.execute("BEGIN IMMEDIATE")
        d = snapshot(db, mid)
        preview = impact(d, rid, request["statement"])
        previous = proposals(db, mid, rid)
        parent = previous[-1]["id"] if previous else rid
        require(request["parent"] == parent, "stale parent; review proposal history")
        require(request["source_id"] != mid and all(
            item["request"]["source_id"] != request["source_id"] for item in previous),
            "provide a new source ID")
        key = f"{rid}-P{len(previous)+1:03d}"
        body = dict(id=key, requirement=rid, meeting=mid, request=request,
                    baseline=preview["original"], status="pending human review",
                    revalidate=[t["id"] for t in preview["direct_links"]["test_scenarios"]],
                    review_configs=[c["id"] for c in preview["direct_links"]["config_changes"]])
        db.execute("INSERT INTO proposals(meeting,rid,parent,body) VALUES(?,?,?,?)",
                   (mid, rid, parent, json.dumps(body)))
        log(db, mid, key, "proposed", "validator", request["source_id"], [rid])
    return body


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--db", default="local/thread.sqlite")
    sub = p.add_subparsers(dest="command", required=True)
    for cmd in ("check", "import"):
        parser = sub.add_parser(cmd)
        parser.add_argument("transcript")
        parser.add_argument("draft")
    for cmd in ("report", "record", "reconcile", "impact", "propose", "history"):
        parser = sub.add_parser(cmd)
        parser.add_argument("meeting")
        if cmd == "record":
            parser.add_argument("action", choices=["customer","specialist","pass","fail","done"])
            for k in ("target", "actor", "note"):
                parser.add_argument(k)
        elif cmd in ("propose", "history"):
            parser.add_argument("requirement")
            if cmd == "propose":
                parser.add_argument("request")
        elif cmd == "impact":
            parser.add_argument("requirement")
            parser.add_argument("proposal")
        elif cmd == "reconcile":
            for k in ("requirement", "source", "target"):
                parser.add_argument(k)
        else:
            parser.add_argument("--json", action="store_true")
    a = p.parse_args()
    if a.command == "check":
        validate(load(a.transcript), load(a.draft))
        print("Draft checks passed. Human review still required.")
        return 0
    with closing(database(a.db)) as db:
        if a.command == "import":
            print(ingest(db, load(a.transcript), load(a.draft)))
        elif a.command == "record":
            record(db, a.meeting, a.action, a.target, a.actor, a.note)
            print("Recorded locally. No external action.")
        else:
            d = snapshot(db, a.meeting)
            if a.command == "report":
                print(json.dumps(d, indent=2, ensure_ascii=False) if a.json else render(d))
            elif a.command == "impact":
                print(json.dumps(impact(d, a.requirement, a.proposal), indent=2, ensure_ascii=False))
            elif a.command == "propose":
                print(json.dumps(propose(db, a.meeting, a.requirement, load(a.request)), indent=2))
            elif a.command == "history":
                require(a.requirement in d["meeting"]["requirement_ids"], "unknown requirement")
                print(json.dumps(proposals(db, a.meeting, a.requirement), indent=2))
            else:
                result = compare(d, a.requirement, a.source, a.target)
                print(json.dumps(result, indent=2))
                return 0 if result["matched"] else 1
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, KeyError, TypeError, OSError, sqlite3.Error, csv.Error) as error:
        sys.exit(f"Blocked: {error}")
