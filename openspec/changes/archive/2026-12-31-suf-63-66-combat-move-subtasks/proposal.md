# Proposal

## Why

SUF-55 "Combat Movement" was implemented end-to-end (commands, input mapper, game loop, kernel move execution, unit tests) without OpenSpec planning artifacts. Subtasks SUF-63 through SUF-66 track the four slices of that work but have no descriptions, no acceptance criteria, and no OpenSpec change. This change formalizes the existing implementation through OpenSpec so the work is traceable, verified, and archived per the project lifecycle.

No code changes are needed: all functions, types, tests, and specs already exist and pass `pnpm verify` (557 tests, 43 files).

## What Changes

- OpenSpec change `suf-63-66-combat-move-subtasks` created to document and archive SUF-63 to SUF-66
- `proposal.md`: this document
- `design.md`: explains why the change is non-architectural (no new rules, no contract changes)
- `tasks.md`: verification tasks (confirm existing tests pass, `pnpm spec:validate`, boundary probes)
- No implementation code, no fixture changes, no spec delta — behavior is unchanged

## Capabilities

### New Capabilities

None. All behavior is already covered by existing capabilities:
- `combat-view` (openspec/specs/combat-view/spec.md) covers screen input → typed commands, move command validation, game loop applying move commands
- `kernel-contract` (openspec/specs/kernel-contract/spec.md) covers CombatState/Combatant types, spendMpToMoveInCombat errors and results

### Modified Capabilities

None. No spec-level requirement changes; implementation already matches existing specs.

## Impact

**Code:** None (all code already implemented)

**APIs:** None (all exports already exist)

**Tests:** All existing tests pass (557 tests, 43 files)

**Out of Scope:** No new behavior; this is documentation and lifecycle formalization only

**skip_specs:** true — no spec-level behavior changes, so no spec delta is required