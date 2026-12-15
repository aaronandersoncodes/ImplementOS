# ImplementOS v0.1 | Implementation evidence toolkit
A local Python prototype for tracing a customer's words through proposed configuration, manual acceptance tests and change review. Synthetic purchase approvals are the first example, not a platform constraint.

## Five-minute review
Read the [sample packet](docs/sample-packet.md) and the [change proposal](docs/sample-proposal.json) directly on GitHub. Open a GitHub issue using the review template to say what to keep, change or block. No installation is needed to review these examples.

## Try it
From this directory with Python 3.11+ (standard library only):

```sh
python3 demo.py
python3 -m unittest
python3 -m unittest discover -s examples/onboarding
```

Open local/demo/packet.md in a Mermaid-capable Markdown viewer. The offline demo rejects a changed quote, generates an implementation packet, detects two swapped dollar amounts and checks a correct export. All inputs are synthetic. The demo uses an in-memory database and replaces only its generated packet.

## Walk a change through the system
Start with a new local database. Import once; reuse the printed meeting ID. IDs below assume a fresh database. Use --db local/second.sqlite before the subcommand for a separate run.

```sh
python3 implementos.py check examples/turns.json examples/draft.json
python3 implementos.py import examples/turns.json examples/draft.json
python3 implementos.py report M-001
python3 implementos.py impact M-001 REQ-001 "Raise the approval threshold to USD 75000"
python3 implementos.py propose M-001 REQ-001 examples/change.json
python3 implementos.py history M-001 REQ-001
python3 implementos.py reconcile M-001 REQ-003 examples/source.csv examples/target.csv
python3 implementos.py reconcile M-001 REQ-003 examples/source.csv examples/wrong.csv
```

The last command should exit 1. Compare A and B, not just totals. The preview points to CFG-001 and TS-001 without rewriting the contract. It lists direct references within one meeting only. Use report M-001 --json for the projected state. CSV comparison expects prefiltered, nonnegative purchase amounts with up to two decimal places, not a general migration service.

The proposal command checks a supplied quote against a supplied follow-up turn, not an external recording. It stores a pending revision, lists directly linked configuration and tests, and leaves the baseline untouched. Submit a subsequent revision with the latest proposal ID as parent and a new source_id. Reusing the old parent fails. There is no automatic acceptance, deployment or rewriting of tests.

## Human review
The following are examples for a human simulating a review after reading the packet. Do not run on behalf of real people.

```sh
python3 implementos.py record M-001 customer M-001 Maya "Simulation: reviewed routing"
python3 implementos.py record M-001 specialist M-001 Lee "Simulation: reviewed design"
python3 implementos.py record M-001 done B-001 Sam "Simulation: sample received"
python3 implementos.py record M-001 fail TS-002 Sam "Simulation: pending row exported"
python3 implementos.py report M-001
```

Two different names are required for design review. Only the listed owner name can log a test or resolve a blocker. Names are self-declared, not authenticated. A manual result is not proof that software executed. The SQLite history is not tamper-proof. No command promotes settings, sends email or changes a vendor system.

## Claude Code
Open this directory in Claude Code. Read CLAUDE.md, then invoke `/draft-meeting examples/turns.json` and supply the example meeting metadata if asked. Inspect local/draft.json and run the check command against it before importing. Keep this separate from the fixture database. The skill is an optional model-assisted drafting workflow, not part of the tested offline path. Do not send real transcripts to a model.

Evidence checks validate literal text, attribution and links, not meaning. A false interpretation beside a true quote can pass. Review every decision, threshold, diagram and approver before trusting it. Treat model output as untrusted text and inspect it before rendering. SQLite contains plaintext turns. Keep all private data outside Git. Use synthetic inputs only.

## Repository
- contract.py: draft shape and evidence checks. examples/draft.json is a complete fixture.
- implementos.py: CLI, SQLite snapshots, review events, Markdown reports and CSV checks.
- examples/onboarding: independent earlier rule checker with unrelated thresholds.
- docs/PLAN.md: end-to-end roadmap, acceptance criteria and next Claude Code task.
- .github/workflows/test.yml: proposed CI matrix. Hosted runs not yet verified.

To prepare a public repository, select only this directory, excluding local files, caches and credentials. Review the diff and choose licensing and visibility before publishing. The private source playbook is deliberately separate.
