# M-001 | Purchase discovery

2026-12-01

Maya described the email process. Sam specified the export and open purchase migration.

Design reviews: 0/2 · UAT passed: 0/3

Draft evidence only. No platform changes, production approval or cutover.

## Current

~~~mermaid
flowchart LR
  A[Email purchase] --> B[Manager]
~~~

## Proposed

~~~mermaid
flowchart LR
  A[Submit] --> B[Manager] --> C{Over 50000? REQ-001}
  C -->|Yes| D[New second review] --> E[Approved]
  C -->|No| E
  E --> F[Nightly export REQ-002]
  G[Open purchases REQ-003] --> A
~~~

## Requirement thread

### REQ-001 | Approval threshold

must · Maya · rule

Every purchase must have one manager approval. Anything over $50,000 needs a second approver.

> Maya at 01:02 (exact): Every purchase must have one manager approval. Anything over $50,000 needs a second approver.

- Design: Email to manager → Approval threshold
- CFG-001 · proposed · Route to one manager, then another approver only when amount_usd > 50000.00. Review: Maya
- TS-001 · Maya · not started · CFG-001
  - Submit $50,000.00 → Submit $50,000.01 → Compare routing
  - Expected: One approval at $50,000.00; two at $50,000.01.

### REQ-002 | Ledger export

must · Sam · integration

We must send approved purchases to Ledger nightly by CSV.

> Sam at 01:25 (exact): We must send approved purchases to Ledger nightly by CSV.

- Design: Not established → Ledger export
- CFG-002 · proposed · Schedule approved purchases CSV to Ledger nightly. Review: Sam
- TS-002 · Sam · not started · CFG-002
  - Approve one purchase and leave another pending → Inspect nightly CSV
  - Expected: Only the approved purchase appears once.

### REQ-003 | Open purchase import

must · Sam · migration

We must migrate open purchases with their IDs and exact dollar amounts.

> Sam at 02:00 (exact): We must migrate open purchases with their IDs and exact dollar amounts.

- Design: Not established → Open purchase import
- CFG-003 · proposed · Map purchase_id and amount_usd without rounding; filter to open purchases. Review: Sam
- TS-003 · Sam · not started · CFG-003
  - Stage one open and one closed purchase → Compare IDs and cents
  - Expected: Only the open ID appears with its exact amount.

## Decisions

- text: Add a second approver above $50,000. · made_by: Maya · timestamp: 01:02 · requirement_ids: ['REQ-001']

## Open Questions

- question: Who approves purchases when a manager is away? · owner: Maya · why_it_matters: Routing during absence · related: ['REQ-001']

## Integrations

- system: Ledger · direction: outbound · data: approved purchases · frequency: nightly · owner: Sam · method: CSV · build_or_buy: undecided · requirement_ids: ['REQ-002']

## Dependencies

- id: B-001 · item: Provide sample Ledger layout · owner: Sam · side: customer · due: 2026-12-04 · blocks: ['CFG-002'] · status: open · requirement_ids: ['REQ-002']

## History

- meeting: M-001 · target: M-001 · action: import · actor: validator · note: 55da303c26a3f10d907304fd223f980047e2446434d7dcde2c869c9dda21f4a2 · refs: REQ-001, REQ-002, REQ-003 · created: 2026-12-15 20:13:31
- meeting: M-001 · target: REQ-001-P001 · action: proposed · actor: validator · note: follow-up-01 · refs: REQ-001 · created: 2026-12-15 20:13:31
