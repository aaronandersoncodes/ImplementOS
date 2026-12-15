# Working agreement for Claude Code

ImplementOS is an offline Python 3.11+ handoff tool. Aaron Anderson owns the implementation method. Keep this repo small, explainable and free of client data. Read README.md and docs/PLAN.md first.

- Run from the root: python3 -m unittest -v; python3 -m unittest discover -s examples/onboarding -v; python3 demo.py.
- For a transcript draft use /draft-meeting with a synthetic turns JSON path. The example meeting metadata is in examples/draft.json. Do not pass customer files to a model. No API keys required for offline commands.
- contract.py validates evidence; implementos.py persists, projects events and reports. IDs in model output are provisional. Never rewrite an existing packet. No automation may self-approve, close blockers or log UAT results. Only humans run record. No production adapters or writes.
- Keep the legacy onboarding example isolated. Its inclusive threshold is deliberately unrelated to the strict purchase threshold.
- For feature requests: first reproduce a failing case, propose a minimal change, implement, run all tests, explain what remains unverified. Never weaken a gate to satisfy an example. Never push or publish unless explicitly authorized.
- Keep customer-specific rules in examples or adapters. No real customer or employer artifacts, prompts containing confidential material, live exports or generated databases in Git.
