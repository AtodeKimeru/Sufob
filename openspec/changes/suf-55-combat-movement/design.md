# Design

## Context

SUF-55 "Combat Movement" is the parent story of subtasks SUF-63 through SUF-66:

- SUF-63: Commands — Add 'move' command type to CombatCommand union (`packages/view/src/input/commands.ts`)
- SUF-64: InputMapper — Map pointer click to move command in movement mode (`packages/view/src/input/InputMapper.ts`)
- SUF-65: GameLoop — Handle move command in applyCommand (`packages/view/src/game/game-loop.ts`)
- SUF-66: Tests — Unit tests for move command flow (`packages/view/test/game-loop-movement.test.ts`)

All four subtasks are complete and archived under OpenSpec change `suf-63-66-combat-move-subtasks` (archived as `2026-12-31-suf-63-66-combat-move-subtasks`). All code already exists, all tests pass (557 tests, 43 files), and `pnpm spec:validate` accepts the subtask change.

This change is not architectural: it documents story-level completion, adds no rules, no commands, no events, no types, and no new capabilities. Existing specs (`combat-view`, `kernel-contract`) already cover all SUF-55 behavior. `skip_specs: true` is set in `.openspec.yaml`.

## Goals / Non-Goals

**Goals:**
- Formalize SUF-55 story-level completion through OpenSpec lifecycle (proposal, design, tasks, verify, archive)
- Reference the subtask change `suf-63-66-combat-move-subtasks` as the implementation record
- Confirm all existing tests pass (`pnpm verify`: 557 tests, 43 files)
- Archive the change and update Jira SUF-55 to Review

**Non-Goals:**
- No implementation code (all code already exists via subtasks)
- No spec delta (behavior unchanged, already covered by existing specs)
- No new capabilities, no contract changes, no architectural decisions

## Decisions

| Decision | Rationale | Alternatives considered |
|---|---|---|
| One OpenSpec change for SUF-55 story level | SUF-55 is the parent story; subtasks carry their own change. This change archives the story itself after subtasks complete. | None needed — story-level closure is the only remaining work |
| `skip_specs: true` | No spec-level behavior changes; existing `combat-view` and `kernel-contract` specs already cover all requirements | Creating delta specs would invent requirements that don't exist |
| Reference subtask change by name | Subtask change `suf-63-66-combat-move-subtasks` is the authoritative implementation record | Duplicating artifact content would create drift |

## Risks / Trade-offs

[Risk] The OpenSpec change documents story-level completion rather than driving new implementation → [Mitigation] Verification focuses on confirming subtask change is archived, existing tests pass, and specs are consistent

[Risk] `skip_specs: true` means no spec delta is produced → [Mitigation] Existing specs already cover all behavior; proposal explicitly lists which specs cover which subtask