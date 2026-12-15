"""Offline policy for synthetic drafts. No approvals or external actions."""
import json
import sys

def review(draft):
    if not isinstance(draft, dict) or set(draft) != {"amount_usd", "steps"}:
        return "block: schema"
    amount, steps = draft["amount_usd"], draft["steps"]
    if type(amount) is not int or amount < 0:
        return "block: amount"
    expected = ["identity", "finance"]
    if amount >= 10000:
        expected.append("executive")
    expected.append("human_review")
    if steps != expected:
        return "block: steps"
    return "ready for human review"

def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("duplicate key")
    return dict(pairs)

def evaluate(raw):
    try:
        return review(json.loads(raw, object_pairs_hook=unique))
    except (ValueError, RecursionError):
        return "block: invalid JSON"

if __name__ == "__main__":
    result = evaluate(sys.stdin.read())
    print(result)
    sys.exit(int(result.startswith("block")))
