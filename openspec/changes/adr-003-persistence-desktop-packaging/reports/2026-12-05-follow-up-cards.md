# Follow-up slice Jira cards (S1–S11)

Change: `adr-003-persistence-desktop-packaging` (SUF-22). All cards are `Tarea` (id 10020) in project SUF. Each card states the slice's owner, its dependencies, and its spec delta capability. Card keys captured on 2026-12-05.

| Slice | Title | Jira key | Owner | Depends on | Spec delta capability |
| --- | --- | --- | --- | --- | --- |
| S1 | Save contract delta and fixtures (Result, code unions, CharacterSaveV1, canonical v1 bytes, version and check-order cases) | SUF-36 | simulation-architect | ADR-003 accepted | kernel-contract |
| S2 | Kernel save codec (Result, CURRENT_SAVE_VERSION, encodeSave, parseSave, empty migration registry) | SUF-37 | kernel-developer | S1 | kernel-contract |
| S3 | Scaffold `packages/persistence` (includes the `packages/persistence/**` grant for kernel-developer) | SUF-38 | kernel-developer (user decision, 2026-12-05) | S2 | none (tooling) |
| S4 | Shared `SaveStore` contract suite and in-memory adapter (never-reject and FIFO cases) | SUF-39 | kernel-developer (user decision, 2026-12-05) | S3 | kernel-contract |
| S5 | IndexedDB adapter, `STORE_*` code mapping, `requestPersistentStorage`, `fake-indexeddb` | SUF-40 | kernel-developer (user decision, 2026-12-05) | S4 | kernel-contract |
| S6 | `StatPointsAllocatedEvent` and `EquipmentChangedEvent` delta and fixtures | SUF-41 | world-progression-designer | S1 | progression |
| S7 | Kernel emits `StatPointsAllocatedEvent` and `EquipmentChangedEvent` | SUF-42 | kernel-developer | S6 | progression |
| S8 | `CharacterCreatedEvent` delta and fixtures (includes the `character-creation` grant for world-progression-designer) | SUF-43 | world-progression-designer (user decision, 2026-12-05) | S1 | character-creation |
| S9 | Kernel emits `CharacterCreatedEvent` | SUF-44 | kernel-developer | S8 | character-creation |
| S10 | Session save behavior delta (boot load, one save per command, phase rule, boot screen, HUD notices) | SUF-45 | simulation-architect (user decision, 2026-12-05) | S1, S6, S8 | kernel-contract |
| S11 | Session controller save wiring, boot screen and HUD notices | SUF-46 | view-developer | S2, S5, S7, S9, S10, ADR-001 view scaffold | kernel-contract |

## Grants recorded in slice cards (not in SUF-22)

- S3 card: the `packages/persistence/**` grant for kernel-developer lands in SUF-38.
- S8 card: the `character-creation` grant for world-progression-designer lands in SUF-43.

## Verification

Each card key above is returned by `createJiraIssue` in Jira's response body (`{"data":{"id":"10071","key":"SUF-36"}}`, etc.). Task 1.1 is complete when this file exists with all eleven keys listed.
