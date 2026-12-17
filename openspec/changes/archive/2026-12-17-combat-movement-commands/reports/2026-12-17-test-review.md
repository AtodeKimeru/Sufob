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

## Review-round additions (after adversarial review round 1)

- `packages/view/test/input-mapper-movement.test.ts`: added `currentMp` to every context; cases for a drag path longer than `currentMp`, confirmation with an empty preview path, and confirmation with an unreachable preview target.
- `packages/view/test/hud-movement-view-model.test.ts`: added cases for a preview target beyond `currentMp` (`previewPath: []`, `previewMpCost: 0`) and for a defeated combatant occupying a board cell.
- `packages/view/test/game-loop-movement.test.ts`: movement log assertions now require the traversed path (`path (1,1)→(1,0)`) and MP cost (`cost 2 MP`).
- `packages/view/test/canvas-controller.test.ts`: added overlay z-order assertion (overlay `zIndex` strictly above every tile/entity slot) and pointermove/pointerup forwarding tests.
- `packages/view/test/fixtures-next/` drafts were moved into root `fixtures/`; updated fixtures: `input-click-drag.json` (over-budget drag case), `input-two-click.json` (empty preview path confirm case), `canvas-overlay.json` (z-order case), `spend-mp-binding.json` (new log text).
