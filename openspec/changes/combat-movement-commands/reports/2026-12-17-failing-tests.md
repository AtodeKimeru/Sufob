# Failing Tests Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17
**Command:** `git checkout 2c02268 -- packages/view/src packages/kernel/src/index.ts && npx vitest run packages/view/test/commands-move.test.ts packages/view/test/hud-movement-view-model.test.ts packages/view/test/canvas-overlay.test.ts packages/view/test/canvas-controller.test.ts packages/view/test/game-loop-movement.test.ts packages/view/test/input-mapper-movement.test.ts` (then `git checkout HEAD -- packages/view/src packages/kernel/src/index.ts`)

**Result:** 18 failed | 19 passed (37 tests) across 6 files (5 files failed, 1 passed), vitest exit code 1.

**Process deviation (recorded):** the implementation slices in `packages/view/src/**` were authored in an earlier session before the fixtures and tests. To obtain genuine failing-test evidence without rewriting history, the pre-implementation sources (`2c02268`, the updated `main` before this change) were restored temporarily into the working tree while the new tests stayed in place. The failures below are real, against the old behaviour, and the sources were restored afterwards.

## Per-file results

- `packages/view/test/commands-move.test.ts` — passed (3 tests): the command type already accepted the `move` shape.
- `packages/view/test/canvas-controller.test.ts` — 2 failed of 3: no highlight rect per reachable cell, overlay not cleared.
- `packages/view/test/canvas-overlay.test.ts` — 2 failed of 4: snapshot carries no `reachableCells`/`previewPath`.
- `packages/view/test/hud-movement-view-model.test.ts` — 8 failed of 9: `currentMp`/`maxMp`/`reachableCells`/`previewPath`/`previewMpCost` are `undefined` in the old view model.
- `packages/view/test/game-loop-movement.test.ts` — 4 failed of 4: `move` is not handled by the loop; state/log assertions fail.
- `packages/view/test/input-mapper-movement.test.ts` — 2 failed of 13: second click and drag release return `null` instead of a `move` command.

## Representative failure excerpts

```
FAIL  packages/view/test/hud-movement-view-model.test.ts > buildHudViewModel movement fields > exposes currentMp and maxMp and computes reachableCells from currentMp
AssertionError: expected undefined to be 3

FAIL  packages/view/test/hud-movement-view-model.test.ts > buildHudViewModel movement fields > returns an empty preview path and zero cost for the active cell itself
AssertionError: expected undefined to deeply equal []
- Expected: []
+ Received: undefined

FAIL  packages/view/test/input-mapper-movement.test.ts > InputMapper movement - click-drag mode > release → validate contiguous path in reachableCells, emit move with dragged path
AssertionError: expected null not to be null

FAIL  packages/view/test/canvas-controller.test.ts > CanvasController movement overlays > draws a reachable highlight per cell and a numbered marker per preview cell
AssertionError: expected [ 'rect:8,8,48,48' ] to have a length of 3 but got 1
```

**Next step:** with `HEAD` restored (implementation + `state.playerId` binding from commit `23d7062`), the same test files pass: `Test Files 11 passed (11), Tests 85 passed (85)` for `packages/view/test/`.
