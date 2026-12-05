# Test review (reconcile-grid-primitives, SUF-11)

No test was deleted. Every change follows a design decision.

| Test file | Change | Reason |
|---|---|---|
| `packages/kernel/test/grid-cell.test.ts` | Calls `cellInBounds(cell, bounds)` and `cellIndex(cell, bounds)` from `../src/index`; asserts `cellIndex` only when the fixture gives a number; describe block renamed | D1: one grid contract on main's API. D4: no `cellIndex` call on out-of-bounds cells |
| `packages/kernel/test/grid.test.ts` (main) | Import path `@sufob/kernel` changed to `../src/index`; nothing else | D6: nothing resolves `@sufob/kernel`; failed on clean main |
| `packages/kernel/test/movement.test.ts` (main) | Same import change; nothing else | D6, plus D7 exports so the names resolve |
| `packages/kernel/test/progression.test.ts` | `verifyCharacter` asserts `maxMp` and `currentMp` | D5: `awardXp` must carry MP over unchanged |
| `packages/kernel/test/grid-board.test.ts` | None | Uses only the `Cell` type and board functions |

Fixture changes: `fixtures/grid/board.json` (re-anchored to the grid spec, keys renamed to `cellInBounds`, `cellIndex` omitted for out-of-bounds cases) and `fixtures/progression/*.json` (MP fields on every character, new case `mp-carried-over-without-level-up`).
