# Boundary probe report — SUF-22 / ADR-003 persistence

Change: `adr-003-persistence-desktop-packaging`. Date: 2026-12-05.

Source: both `pnpm verify` runs (run 1 and run 2), `check:boundaries` stage.

## Probe results

| Probe | Result | Meaning |
|-------|--------|---------|
| DOM probe | OK | `document` is not found inside `packages/kernel` — kernel isolation holds (no browser storage APIs reachable from kernel). |
| Lint probe | OK | `Math.random()` triggers `no-restricted-syntax` — kernel boundary holds (no nondeterminism in kernel). |
| Fixture probe | OK ×10 | All 10 fixtures resolve to their spec anchors: |

| Fixture id | Spec anchor |
|------------|-------------|
| fixtures/grid/board-creation.json | openspec/specs/kernel-contract/spec.md#board-creation-createcombatboard |
| fixtures/grid/board.json | openspec/specs/grid/spec.md#cell-and-gridbounds-types |
| fixtures/grid/occupancy.json | openspec/specs/kernel-contract/spec.md#occupancy-queries-and-determinism-combatantat-combatantsonboard |
| fixtures/grid/placement.json | openspec/specs/kernel-contract/spec.md#validated-placement-placecombatant |
| fixtures/kernel/character-creation.json | openspec/specs/character-creation/spec.md#character-creation-succeeds-for-a-valid-name |
| fixtures/kernel/integer-floor-division.json | openspec/specs/kernel-contract/spec.md#integer-floor-division |
| fixtures/progression/immutable-fields.json | openspec/specs/progression/spec.md#unchanged-character-fields |
| fixtures/progression/invalid-xp.json | openspec/specs/progression/spec.md#invalid-xp-amounts-are-rejected |
| fixtures/progression/level-cap.json | openspec/specs/progression/spec.md#level-cap-at-10-stops-progression |
| fixtures/progression/xp-threshold.json | openspec/specs/progression/spec.md#character-gains-xp-and-crosses-a-level-threshold |

## Count

OK lines: 12 (2 standalone probes + 10 fixture probes).

All probes passed in both runs. No boundary drift introduced by the docs-only change (new ADR file + ADR-000/ADR-001 edits only).
