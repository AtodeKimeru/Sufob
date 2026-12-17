# Test Review Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17

## Existing tests updated

- `packages/view/test/input-mapper.test.ts` — the `makeContext` helper now supplies the new `InputContext` movement fields (`reachableCells: new Set()`, `activeCell`, `movementMode: 'idle'`, `previewTarget: null`, `previewPath: []`).
- `packages/view/test/input-mapper-movement.test.ts` — added click-drag rejection cases (empty drag path, non-adjacent first step, contiguous path that leaves `reachableCells`) and aligned the two-click expectations with the `mapPointer` contract.

## New test files

- `packages/view/test/commands-move.test.ts`
- `packages/view/test/hud-movement-view-model.test.ts`
- `packages/view/test/canvas-overlay.test.ts`
- `packages/view/test/canvas-controller.test.ts`
- `packages/view/test/game-loop-movement.test.ts`

## Deletions

None. In particular, no existing assertion was removed; the enemy-active move test was initially written as `it.fails` while the player-turn gate was missing and was converted to a normal passing `it` once `applyKernelCommand` passed `state.playerId` to `spendMpToMoveInCombat`.
