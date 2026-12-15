# ImplementOS | End-to-end delivery plan

## What works now
The v0.1 local prototype takes structured transcript turns plus a draft. It checks evidence and links, stores snapshots, generates Markdown and JSON, tracks manual reviews, compares prefiltered purchase exports and previews direct change impact. No live capture, automated vendor configuration, identity verification, production approval or hosted portal exists. The Claude Code prompt still needs an interactive trial.

## Workflow and gates
| Phase | Candidate automation | Required human decision or exit evidence |
|---|---|---|
| Sales handoff | Compare promises with purchased scope | Confirm disputed commitments |
| Kickoff | Generate milestones, owners and access requests | Agree scope and timeline |
| Discovery | Extract quoted statements and missing details | Resolve uncertain statements |
| Requirements | Flag conflicting rules and missing tests | Accept a versioned baseline |
| Design | Compare current and future maps, native vs custom options | Customer and specialist review |
| Configuration | Preview changes and sandbox diff | Approve a reversible sandbox plan |
| Integration | Map ownership, direction, schedule and failures | IT validates mapping and test environment |
| Migration | Profile, transform and reconcile IDs and money | Data owner accepts exceptions and cutover |
| UAT | Generate boundary cases and collect results | Business owner signs off after retest |
| Training | Generate guides from accepted settings | Confirm role-specific instructions |
| Launch | Assemble blockers, rollback evidence and sign-offs | Named go/no-go decision; no automatic release |
| Hypercare | Connect incidents to original decisions | Triage new work into another version |

## Build order and acceptance

1. **Implemented: versioned change requests.** Proposals retain the source turn, quote and parent ID. The example change from 50,000 to 75,000 preserves the historical rule and marks the linked test for revalidation. Stale parents are rejected. Acceptance is not implemented.
2. **Independent sandbox evaluation.** Implement a synthetic routing adapter with exact decimal comparisons. Test just below, at and above each threshold. Detect a faulty inclusive comparison independently of generated expectations. Report false accepts and false rejects, not just overall passes.
3. **Discovery and handoff.** Add a fictional sales agreement and follow-up meeting. Link conflicting promises, require human resolution and generate kickoff actions. Add a second domain fixture for contractor onboarding before committing to a real vendor.
4. **Integration and migration.** Validate field mappings, row counts, duplicate keys and totals against two export formats. Show exceptions and require approval for transformations. Never modify legacy records.
5. **Review workspace.** Add role-based access, isolated workspaces and authenticated review history before real users. Generate task lists, approval requests and acceptance evidence. Critical failures must block readiness regardless of overall score.
6. **Launch rehearsal and hypercare.** Generate documentation, practice rollback in a simulator and trace a support issue back to a requirement. Keep production out of scope until a separate human decision.

## Claude Code handoff
Start with: “Read CLAUDE.md and docs/PLAN.md. Implement milestone 2 only. Write boundary tests first. Keep the proposal distinct from accepted state. Run both suites and demo.py. Report remaining limitations. Do not publish.”

## Unresolved product choices
The intended open-source license, commercial model, first real platform, approval authority and external integrations have not been selected. The local Python CLI and synthetic purchase example are reversible defaults. No real customer material or measured savings are claimed.
