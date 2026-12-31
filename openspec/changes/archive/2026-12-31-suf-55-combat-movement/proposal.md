# Proposal

## Why

SUF-55 "Combat Movement: Move command, input mapper, and pointer-to-cell mapping" lets the player issue combat moves: pick a target cell from screen/pointer coordinates, validate the path structurally, emit a typed `move` command, and have the kernel apply it via `spendMpToMoveInCombat`. All implementation work is tracked in subtasks SUF-63 through SUF-66, which are complete and archived under change `suf-63-66-combat-move-subtasks`. This OpenSpec change formally archives SUF-55 itself at story level.

## What Changes

- OpenSpec change `suf-55-combat-movement` created to document and archive SUF-55 at story level
- `proposal.md`: this document
- `design.md`: explains why the change is non-architectural (no new rules, no contract changes; all behavior implemented via subtasks)
- `tasks.md`: verification tasks (confirm subtask change archived, `pnpm verify` passes, `pnpm spec:validate` passes)
- No implementation code, no fixture changes, no spec delta — behavior is unchanged and already delivered via subtasks SUF-63 to SUF-66

## Capabilities

### New Capabilities

None. All behavior is delivered through subtasks SUF-63 to SUF-66 (archived under change `suf-63-66-combat-move-subtasks`).

### Modified Capabilities

None. No spec-level requirement changes; existing `combat-view` and `kernel-contract` specs already cover all SUF-55 behavior.

## Impact

**Code:** None (all code already implemented via subtasks SUF-63 to SUF-66)

**APIs:** None (all exports already exist)

**Tests:** All existing tests pass (557 tests, 43 files)

**Out of Scope:** No new behavior; this is story-level documentation and lifecycle formalization only

**skip_specs:** true — no spec-level behavior changes, so no spec delta is required