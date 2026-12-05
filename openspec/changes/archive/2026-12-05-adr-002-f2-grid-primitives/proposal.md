# Proposal

## Why

Grid primitives are prerequisites for all tactical combat logic: pathfinding, movement, line-of-sight, and occupancy checking. Currently the kernel has no grid types or pathfinding algorithms. This change implements the foundational grid contract from ADR-002 §2.1 D1 (orthogonal grid, 4-way movement) and §2.5 D5 (A* pathfinding, Dijkstra reachable set). These primitives unblock movement operations (SUF-6), line-of-sight (ADR-002 F3), and future combat rules.

## What Changes

- Introduce three new grid modules under `packages/kernel/src/grid/`:
  - `cell.ts`: Cell type, GridBounds, and navigation helpers
  - `astar.ts`: A* pathfinding with Manhattan heuristic, lazy binary min-heap, (f, y, x) ordering
  - `reachable.ts`: Dijkstra reachable set with (cost, y, x) ordering
  - `index.ts`: Barrel exports
- Export grid types and functions from main kernel API (`packages/kernel/src/index.ts`)
- Add MP fields to Character interface (`maxMp`, `currentMp`) for SUF-6 integration

## Capabilities

### New Capabilities

- `grid`: Kernel grid contract providing Cell type, GridBounds, A* pathfinding, Dijkstra reachable set for movement, navigation, and tactical combat on a 4-directional orthogonal grid per ADR-002 D1, D5, D7.

### Modified Capabilities

- `character`: Add `maxMp` and `currentMp` fields (read-only) to represent per-turn movement budget.

## Impact

**Code:**
- `packages/kernel/src/grid/` — new module (4 files)
- `packages/kernel/src/character/character.ts` — add MP fields
- `packages/kernel/src/index.ts` — export grid types and functions

**APIs:**
- Kernel exports: `Cell`, `GridBounds`, `astar`, `reachable`, `GridRules`, `PathResult`, `ReachableResult`

**Tests:**
- `packages/kernel/test/grid.test.ts` — 60+ fixture-driven test cases
- `packages/kernel/test/grid-fixtures.ts` — comprehensive fixture definitions

**Out of Scope:**
- Line-of-sight (Supercover, ADR-002 F3)
- Combat rules (Tackle/Lock, spell AoE, ADR-002 follow-up)
- View layer projection (ADR-001)
- MP replenishment (combat turn system, outside this change)
