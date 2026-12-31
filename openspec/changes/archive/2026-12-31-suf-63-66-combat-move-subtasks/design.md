# Design

## Context

All four subtasks (SUF-63 to SUF-66) are already implemented in code and covered by existing tests:

- SUF-63 (CombatCommand union with `move`): `packages/view/src/input/commands.ts` already includes `{ kind: 'move'; path: readonly Cell[] }`
- SUF-64 (InputMapper move mapping): `packages/view/src/input/InputMapper.ts` already maps pointer/click-drag to move commands with structural path validation
- SUF-65 (GameLoop move handling): `packages/view/src/game/game-loop.ts` already calls `spendMpToMoveInCombat(state, command.path, state.playerId)` for `move` commands
- SUF-66 (Unit tests): `packages/view/test/game-loop-movement.test.ts` already tests valid move, rejected paths, enemy-turn rejection, and immutability

No kernel-contract changes, no new capabilities, no behavior changes. Existing specs (`combat-view`, `kernel-contract`) already cover all behavior. `skip_specs: true` is set in `.openspec.yaml`.

This change is not architectural: it documents existing implementation, adds no rules, no commands, no events, no types, and no new capabilities. Per AGENTS.md, design.md is written here because the change does not touch the simulation contract (no `simulation-architect` or kernel-contract delta needed).

## Goals / Non-Goals

**Goals:**
- Formalize SUF-63 to SUF-66 through OpenSpec lifecycle (proposal, design, tasks, verify, archive)
- Confirm all existing tests pass (`pnpm verify`: 557 tests, 43 files)
- Archive the change and update Jira tickets to Done/Review

**Non-Goals:**
- No implementation code (all code already exists)
- No spec delta (behavior unchanged, already covered by existing specs)
- No new capabilities, no contract changes, no architectural decisions

## Decisions

| Decision | Rationale | Alternatives considered |
|---|---|---|
| One OpenSpec change for all four subtasks | All four are slices of the same SUF-55 combat-move feature; code and tests are interrelated | Four separate changes would duplicate artifacts for the same feature |
| `skip_specs: true` | No spec-level behavior changes; existing `combat-view` and `kernel-contract` specs already cover all requirements | Creating delta specs would invent requirements that don't exist (prohibited by openspec-propose guidance) |
| No subagents for implementation | Code already exists and tests pass; no implementation slices to delegate | kernel-developer / view-developer would have nothing to implement |

## Risks / Trade-offs

[Risk] The OpenSpec change documents code that already exists rather than driving new implementation → [Mitigation] Verification focuses on confirming existing tests pass and specs are consistent, not on writing new code

[Risk] `skip_specs: true` means no spec delta is produced → [Mitigation] Existing specs already cover all behavior; proposal explicitly lists which specs cover which subtask