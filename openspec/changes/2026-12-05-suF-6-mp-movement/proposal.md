# Proposal

## Why

Combat requires movement. The player character must spend Movement Points (MP) to move across the grid, with the range visible before committing. Currently the kernel has no movement operations or MP fields on the character. This change implements the core movement contract: compute the visible range (Dijkstra reachable set within an MP budget) and execute a move with MP deduction. This is prerequisite for combat turns to progress.

## What Changes

- Add `currentMp: number` field to `Character` interface
- Introduce two pure kernel operations:
  - `computeMovementRange(startCell, mpBudget, gridRules)` — computes Dijkstra reachable set within MP budget; returns cells sorted by `(cost, y, x)` for deterministic ordering
  - `spendMpToMove(character, startCell, targetCell, mpBudget, gridRules)` — validates target is in range, deducts MP, returns updated character and move metadata
- Both operations follow the `awardXp` pattern: pure functions, tagged-union results `{ ok | error }`, immutable inputs, never throw
- Export both functions and their types from `packages/kernel/src/index.ts`

## Capabilities

### New Capabilities

- `movement`: Kernel operations for computing movement range (Dijkstra reachable set) and executing moves with MP deduction on a 4-directional orthogonal grid. Base 3 MP per turn, 1 MP per cell, no diagonal movement.

### Modified Capabilities

- `character`: Add `currentMp: number` field (read-only on Character interface); no other changes.

## Impact

**Code:**
- `packages/kernel/src/character/character.ts` — add field
- `packages/kernel/src/movement/` (new module) — movement operations
- `packages/kernel/src/index.ts` — export movement functions and types

**APIs:**
- Kernel exports `computeMovementRange` and `spendMpToMove`; both are pure and deterministic

**Tests:**
- Fixture-driven tests under `packages/kernel/test/movement.test.ts` and `fixtures/movement/`

**Out of Scope:**
- Grid primitives (Cell, GridBounds, A*, Dijkstra reachable set) — these are ADR-002 F2 and must be implemented first (not part of this change)
- View layer (movement range highlight, input mapping) — kernel only
- MP replenishment at turn start — belongs to combat turn system, outside this change
- Terrain costs, special movement types (flying, teleport) — MVP only: 1 MP per orthogonal cell
