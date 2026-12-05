# Tasks: OpenSpec change `reconcile-grid-primitives` (SUF-11)

Branch: `feature/SUF-11-combat-grid-board`, with a merge of `origin/main` (051a230) in progress.
Jira: SUF-11. Follows the archived change `2026-12-05-combat-grid-board`.

## Step 0: Feature branch

- [x] Existing branch `feature/SUF-11-combat-grid-board`; not on `main`.

## Step 1: Spec delta and fixtures before code

- [x] `proposal.md` (spec-driven-dev), `design.md` (simulation-architect), `specs/grid/spec.md` (MODIFIED), `specs/kernel-contract/spec.md` (REMOVED).
- [x] `fixtures/grid/board.json`: `spec` set to `openspec/specs/grid/spec.md#cell-and-gridbounds-types`; `isInBounds` keys renamed to `cellInBounds`; numeric values unchanged.

## Step 2: Failing tests before implementation

- [x] Update `grid-cell.test.ts` to call `cellInBounds(cell, bounds)` and `cellIndex(cell, bounds)` from `../src/index`; run before resolving `cell.ts` and confirm the failure (conflict markers or missing export). Save output to `reports/2026-12-05-failing-tests.md`.

## Step 3: Review existing tests

- [x] Confirm main's `grid.test.ts`, A*, reachable and movement tests still pass with the integer check added; record in `reports/2026-12-05-test-review.md` if any test changes.

## Step 4: Gate twice and save the report

- [x] `pnpm verify` twice, then `pnpm spec:validate`; save `reports/2026-12-05-verify.md`.

## Step 5: Boundary probes

- [x] `check:boundaries` passes as part of `pnpm verify`; `board.json` resolves to the `grid` spec.

## Step 6: Adversarial review

- [x] Launch adversarial-reviewer on the merge resolution; record in `reports/2026-12-05-adversarial-review.md`.

## Step 7: Manual playtest

- [x] N/A: no `packages/view` work.

## Step 8: Documentation

- [x] N/A: no ADR, README or AGENTS.md change.

## Implementation (kernel-developer)

### T1: Resolve the merge on one contract (Done when conflicts are gone and the gate passes)

- [x] `grid/cell.ts`: main's version, `cellInBounds` with `Number.isInteger` checks (design D1).
- [x] `src/index.ts`: conflict resolved per design D3.
- [x] `grid/board.ts`: check `cellInBounds` before `cellIndex` in `placeCombatant` and `combatantAt`; error codes and order unchanged.
- [x] `grid-board.test.ts`: no change expected; confirm.

### T2: Fix main's pre-existing gate failures (design D5, D6; user decision; Done when typecheck and all test files pass)

- [x] Progression delta `specs/progression/spec.md` (MODIFIED "Unchanged character fields") placed from simulation-architect's draft.
- [x] Fixtures: `maxMp`/`currentMp` added to every character in `fixtures/progression/*.json` (`currentMp: 2` in `character-identity-and-stats-immutable` so a refill bug fails); new case `mp-carried-over-without-level-up`.
- [x] `progression.test.ts`: `verifyCharacter` asserts `maxMp` and `currentMp`; red run before the code fix.
- [x] `progression.ts`: `awardXp` copies `maxMp` and `currentMp`; doc comment lists them.
- [x] `grid.test.ts`, `movement.test.ts`: imports changed to `../src/index` (kernel-developer).
- [x] Movement exports per design D7: `computeMovementRange`, `spendMpToMove`, types `MovementRangeResult`, `MoveResult`, `ReachableCell` added to `src/index.ts`.
- [x] Six SUF-6 notes files under `packages/kernel/` formatted with Prettier; move or delete pending user decision.

## Sync and archive

- [x] Sync both deltas; `pnpm spec:validate`; archive with `git mv` to `openspec/changes/archive/2026-12-05-reconcile-grid-primitives/`; record in `reports/2026-12-05-archive.md`.
- [ ] Fetch before push; push the merge commit; comment on PR #12 and SUF-11.

## Deviations from `docs/openspec-tasks-mandatory-steps.md`

| Step | Deviation | Reason |
|------|-----------|--------|
| 1, 2 | spec-driven-dev edits fixtures and runs commands | Subagents have no shell; the write tool is denied under `fixtures/` |
| 6 | Two commits: the merge commit fails the gate, the branch tip passes | User decision on review B-2; origin/main already failed the gate |
| 2 | Red state is the unresolved merge, not a missing module | The code exists on both sides; the change unifies it |
