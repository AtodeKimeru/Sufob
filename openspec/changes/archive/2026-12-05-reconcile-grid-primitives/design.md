# Design: reconcile-grid-primitives

Author: simulation-architect (placed by spec-driven-dev).

## D1: One contract, main's API

Grid primitive contract unified on main's API: `cellInBounds(cell, bounds)`, `cellIndex(cell, bounds): number`, `neighbors(cell)`. `cellInBounds` gains an integer check. `isInBounds` and the checked `cellIndex(bounds, cell)` are removed.

Reasons:
- Main's API has three consumers (`astar.ts`, `reachable.ts`, `movement.ts`) and a canonical spec; SUF-11's had one consumer (`board.ts`).
- Two bounds checks under different names would drift, and `cellIndex` would mean two things.
- The integer check is strictly stricter. For integer inputs, A*, reachable and movement results do not change. A non-integer start or target cell is now rejected with the existing out-of-bounds error; before, it passed the bounds check and read `collision[1.5]` as free (review finding 1). It closes the gap where `{ x: 1.5 }` passed main's check and gave a fractional index.
- The unchecked `cellIndex` suits main's hot loops. `board.ts` keeps its safety by checking `cellInBounds` first.

## D2: Where the rule lives

The `grid` capability, requirement "Cell and GridBounds types", is the only home for the primitives. The `kernel-contract` requirement "Grid model (Cell, GridBounds, isInBounds, cellIndex)" is removed. Board requirements stay in `kernel-contract` and rely on the `grid` bounds rule.

## D3: Exports

`Cell` and `GridBounds` are interfaces, so `index.ts` exports them with `export type`. Board exports are unchanged from SUF-11 D7.

## D4: Fixture semantics

`fixtures/grid/board.json` omits `cellIndex` for out-of-bounds cases: callers must not call `cellIndex` on an out-of-bounds cell. Tests assert `cellIndex` only when the expected value is a number (review NB-2: a `null` value was an assertion the test never ran).

## D5: Progression keeps MP unchanged

`awardXp` carries `maxMp` and `currentMp` over unchanged. This fixes TS2739 on main, where SUF-6 added the fields to `Character` but `awardXp` did not set them. MP growth on level-up is out of scope; it needs its own change with a formula and fixtures. This matches HP, which level-up already leaves alone.

## D6: Main's pre-existing gate failures fixed here (user decision)

- `grid.test.ts` and `movement.test.ts` imported `@sufob/kernel`, which nothing resolves; they now import `../src/index`.
- Six SUF-6 notes files under `packages/kernel/` were not Prettier-formatted; they are formatted in place. Whether to move or delete them is pending a user decision.

## D7: Public entry point exports movement

`src/index.ts` exports `computeMovementRange` and `spendMpToMove`, plus their result types `MovementRangeResult`, `MoveResult` and `ReachableCell`. SUF-6 defined and exported them from `movement/movement.ts` but not from the package entry, so `movement.test.ts` could not resolve them (gate fix). No behavior changes.
