# Onboarding draft checker
AI-assisted starter for an independent portfolio exercise. This is not employer code or a live model integration. It checks a draft plan, not actual identity or approval events. The policy and dollar threshold are fictional.

Run from the extracted workflow-review directory with Python 3:
```sh
python3 -m unittest -v
echo '{"amount_usd":9999,"steps":["identity","finance","human_review"]}' | python3 check.py
echo '{"amount_usd":10000,"steps":["identity","finance","human_review"]}' | python3 check.py
```
The first draft goes to review. The second exits 1 because executive review is missing before human review. Only nonnegative whole USD amounts are allowed. Exact step ordering is intentional. The 19 hand-written cases exercise rules, not model accuracy. Nothing is executed externally. Before using this as a portfolio piece, extend it, explain the tradeoffs and disclose assistance.
