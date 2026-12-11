# Boundary Probes Report (2026-12-11)

## Pnpm Spec:Validate

Command: `pnpm spec:validate`

**Results**:
- All spec files validate correctly
- Fixture references resolve to correct specs

## Pnpm Check:Boundaries

Command: `node scripts/check-boundaries.mjs`

### Probe Results

| Probe | Status | Details |
|-------|--------|---------|
| DOM Probe | OK | document is not found (kernel isolation holds) |
| Lint Probe | OK | Math.random() triggers no-restricted-syntax (kernel boundary holds) |

### Fixture Resolution Matrix

| Fixture | Resolved Spec |
|---------|---------------|
| fixtures/grid/board-creation.json | openspec/specs/kernel-contract/spec.md |
| fixtures/grid/board.json | openspec/specs/grid/spec.md |
| fixtures/grid/occupancy.json | openspec/specs/kernel-contract/spec.md |
| fixtures/grid/placement.json | openspec/specs/kernel-contract/spec.md |
| fixtures/kernel/character-creation.json | openspec/changes/spell-unlocks/specs/character-creation/spec.md |
| fixtures/kernel/integer-floor-division.json | openspec/specs/kernel-contract/spec.md |
| fixtures/progression/immutable-fields.json | openspec/changes/spell-unlocks/specs/progression/spec.md |
| fixtures/progression/invalid-xp.json | openspec/specs/progression/spec.md |
| fixtures/progression/known-spells.json | openspec/changes/spell-unlocks/specs/progression/spec.md |
| fixtures/progression/level-cap.json | openspec/specs/progression/spec.md |
| fixtures/progression/spell-catalog.json | openspec/changes/spell-unlocks/specs/progression/spec.md |
| fixtures/progression/spell-unlocks.json | openspec/changes/spell-unlocks/specs/progression/spec.md |
| fixtures/progression/starting-spell.json | openspec/changes/spell-unlocks/specs/progression/spec.md |
| fixtures/progression/xp-threshold.json | openspec/specs/progression/spec.md |

### New Fixtures Verification

All new fixtures introduced by SUF-12 resolve correctly:
- ✓ fixtures/progression/spell-catalog.json → spell-catalog spec
- ✓ fixtures/progression/spell-unlocks.json → spell-unlocks spec
- ✓ fixtures/progression/known-spells.json → known-spells spec
- ✓ fixtures/progression/starting-spell.json → starting-spell spec

### Result: ALL BOUNDARY PROBES PASSED
