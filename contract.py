"""Validate draft evidence before assigning durable IDs. Standard library only."""
import json
import re
from datetime import date
from difflib import SequenceMatcher
from pathlib import Path


def require(ok, why):
    if not ok:
        raise ValueError(why)


def unique(pairs):
    require(len(dict(pairs)) == len(pairs), "duplicate JSON key")
    return dict(pairs)


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"), object_pairs_hook=unique)


def fields(row, names):
    require(isinstance(row, dict), "expected object")
    for k in names.split():
        require(isinstance(row.get(k), str) and row[k].strip(), f"missing text: {k}")


def array(row, key, minimum=0):
    items = row.get(key)
    require(isinstance(items, list) and len(items) >= minimum, f"invalid array: {key}")
    return items


def links(row, key, valid, minimum=1):
    values = array(row, key, minimum)
    require(all(isinstance(v, str) and v in valid for v in values), f"broken link: {key}")
    require(len(values) == len(set(values)), f"duplicate link: {key}")
    return set(values)


def index(rows, prefix):
    ids = {}
    for row in rows:
        fields(row, "id")
        key = row["id"]
        require(re.fullmatch(prefix + r"-\d+", key) and key not in ids, f"invalid or duplicate ID {key}")
        ids[key] = row
    return ids


def verify(turns, quote):
    fields(quote, "speaker timestamp text")
    words = quote["text"].split()
    require(5 <= len(words) <= 40, "quote must contain 5 to 40 words")
    turn = turns.get((quote["speaker"], quote["timestamp"]), "")
    if quote["text"] in turn:
        return "exact"
    a, b = quote["text"].casefold().split(), turn.casefold().split()
    if any(SequenceMatcher(None, a, b[i:i+len(a)]).ratio() >= .78 for i in range(len(b))):
        return "close"
    return "missing"


def validate(transcript, d):
    require(isinstance(d, dict), "expected a draft object")
    sections = ("requirements decisions open_questions changes test_scenarios "
                "config_changes dependencies integrations").split()
    require(set(d) == set(sections + ["meeting", "as_is_mermaid", "to_be_mermaid"]),
            "expected the draft keys in examples/draft.json")
    for key in sections:
        for row in array(d, key):
            fields(row, "")
    fields(d, "as_is_mermaid to_be_mermaid")
    m = d["meeting"]
    fields(m, "id held_on title workflow summary")
    date.fromisoformat(m["held_on"])
    index([m], "M")
    people = array(m, "attendees", 1)
    require(all(isinstance(p, str) and p.strip() for p in people), "invalid attendees")
    require(isinstance(transcript, list) and transcript, "expected transcript turns")
    turns = {}
    for t in transcript:
        fields(t, "speaker timestamp text")
        key = t["speaker"], t["timestamp"]
        require(key not in turns, "ambiguous speaker and timestamp")
        turns[key] = t["text"]
    req = index(d["requirements"], "REQ")
    require(req, "no requirements")
    configs = index(d["config_changes"], "CFG")
    tests = index(d["test_scenarios"], "TS")
    index(d["dependencies"], "B")
    failures = []
    for key, r in req.items():
        fields(r, "title statement type priority owner meeting workflow stage")
        require(r["meeting"] == m["id"] and r["stage"] == "discovered", "wrong meeting or stage")
        require(r["type"] in "rule fee data integration notification report migration process".split(), "type")
        require(r["priority"] in ("must", "should", "could"), "priority")
        r["quote_check"] = verify(turns, r.get("quote"))
        if r["quote_check"] != "exact":
            failures.append(f"{key}: {r['quote_check']} quote")
    require(not failures, "; ".join(failures))
    require(len({r["workflow"] for r in req.values()}) == 1, "one workflow per meeting")
    for row in d["open_questions"]:
        fields(row, "question owner why_it_matters")
        links(row, "related", req, 0)
    mapped = set()
    for row in d["changes"]:
        fields(row, "from to")
        mapped.update(links(row, "requirement_ids", req))
    require(mapped == set(req), "missing design link")
    for row in d["decisions"]:
        fields(row, "text made_by timestamp")
        require((row["made_by"], row["timestamp"]) in turns, "decision source")
        links(row, "requirement_ids", req)
    for row in configs.values():
        fields(row, "object action target detail needs_approval_from")
        require(row["object"] in "workflow fee record_type role notification report integration data_field".split(),
                "config object")
        require(row["action"] in ("create", "update") and row.get("status") == "proposed", "config state")
        links(row, "requirement_ids", req)
    tested, covered = set(), set()
    for t in tests.values():
        fields(t, "title assigned_to expected")
        steps = array(t, "steps", 2)
        require(len(steps) <= 5 and all(isinstance(s, str) and s.strip() for s in steps), "steps")
        require(t.get("status") == "not started" and t.get("note") == "", "no model test results")
        ids = links(t, "requirement_ids", req)
        tested.update(ids)
        for c in links(t, "config_ids", configs, 0):
            require(set(configs[c]["requirement_ids"]) <= ids, f"{c}: inconsistent test links")
            covered.add(c)
    require(covered == set(configs), "untested configuration")
    require(all(k in tested for k, r in req.items() if r["priority"] == "must"), "untested must")
    for b in d["dependencies"]:
        fields(b, "item owner side due")
        date.fromisoformat(b["due"])
        require(b["side"] in ("us", "customer") and b.get("status") == "open", "blocker")
        refs = links(b, "blocks", configs | tests)
        require(links(b, "requirement_ids", req) == set().union(*[(configs | tests)[k]["requirement_ids"] for k in refs]),
                "blocker requirements")
    catalog = set()
    for row in d["integrations"]:
        fields(row, "system direction data frequency owner method build_or_buy")
        catalog.update(links(row, "requirement_ids", req))
    require(all(k in catalog for k, r in req.items() if r["type"] == "integration"), "missing integration")
    return d
