# Failing tests (reconcile-grid-primitives, SUF-11)

`timeout 300 pnpm test` with the merge of origin/main (051a230) unresolved and `grid-cell.test.ts` updated to the main API: exit 1, 7 of 7 test files fail.

- 5 files fail to transform because `cell.ts`, `index.ts` and `board.ts` still contain conflict markers. This is the expected red state.
- `grid.test.ts` and `movement.test.ts` (from main) fail with `Cannot find package '@sufob/kernel'`.

## Pre-existing defect on main

Checked in a clean detached worktree of origin/main: `npx vitest run` gives 2 failed | 3 passed files, with the same `Cannot find package '@sufob/kernel'` error. Main's SUF-6 tests import the package by name, and nothing resolves that name (no workspace dependency, no alias, no `exports` self-reference). Main's `pnpm verify` cannot pass as merged. The fix is not yet decided.

## T2: MP carry-over and movement exports

After the test imports changed to `../src/index` and `verifyCharacter` gained MP asserts, `timeout 300 pnpm test` gives exit 1: 2 failed | 5 passed files, 24 failed | 120 passed tests (144).

- `progression.test.ts`: every character case fails because `awardXp` drops `maxMp` and `currentMp`, so they come back `undefined`.
- `movement.test.ts`: `TypeError: computeMovementRange is not a function` and `spendMpToMove is not a function`, because `src/index.ts` does not export them (design D7).

Fails for the right reasons: these are the D5 and D7 gaps.
