# Proposal: reconcile-grid-primitives (SUF-11)

## Why

SUF-6 (PRs #11 and #13) and SUF-11 merged two different grid primitive contracts. Main has `cellInBounds(cell, bounds)` and an unchecked `cellIndex(cell, bounds): number`, owned by the `grid` spec. SUF-11 has `isInBounds(bounds, cell)` and a checked `cellIndex(bounds, cell): number | undefined`, owned by `kernel-contract`. Merging `origin/main` into `feature/SUF-11-combat-grid-board` conflicts in `packages/kernel/src/grid/cell.ts` and `packages/kernel/src/index.ts`. Two contracts for the same primitives would drift.

## What changes

- One grid primitive contract: main's names and argument order. `cellInBounds` also rejects non-integer coordinates, the stricter rule from SUF-11.
- `grid` spec: MODIFIED "Cell and GridBounds types". Adds the integer rule and corrects the `cellIndex` signature to take `bounds`.
- `kernel-contract` spec: REMOVED "Grid model (Cell, GridBounds, isInBounds, cellIndex)", superseded by the `grid` requirement.
- `board.ts` checks `cellInBounds` before calling `cellIndex`. Error codes and validation order are unchanged.
- `fixtures/grid/board.json` is re-anchored to `openspec/specs/grid/spec.md#cell-and-gridbounds-types`, with keys renamed to `cellInBounds`.

## Impact

- Code: `packages/kernel/src/grid/cell.ts`, `grid/board.ts`, `src/index.ts`, `test/grid-cell.test.ts`.
- Fixtures: `fixtures/grid/board.json`.
- No change to A*, reachable or movement behavior: they only produce integer cells.
- Not architectural beyond the contract choice; simulation-architect owns `design.md`.
