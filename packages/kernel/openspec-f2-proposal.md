# Proposal

## Why

Grid primitives are prerequisites for all spatial logic in the SUFOB kernel: movement pathfinding, line-of-sight computation, occupancy checking, and reachability analysis. Without a deterministic, integer-only grid foundation, combat operations cannot be tested headlessly or replayed reliably.

ADR-002 specifies the grid contract (§2.1 D1: orthogonal, 4-way, integer cells; §2.5 D5: A* and Dijkstra with specific heap ordering). This change implements that contract as pure kernel types and functions, making it available for SUF-6 (movement operations), SUF-7 (line of sight), and future combat rules.

## What Changes

Introduces three new grid modules under `packages/kernel/src/grid/`:

1. **Cell types and helpers** (`cell.ts`)
   - `Cell` interface: `{ x: number; y: number }`
   - `GridBounds` interface: `{ width: number; height: number }`
   - `cellInBounds(cell, bounds)` — validates bounds
   - `cellIndex(cell, bounds)` — row-major storage index
   - `neighbors(cell)` — returns [N, E, S, W] in order

2. _*A* pathfinding_* (`astar.ts`)
   - `GridRules` interface: bounds, collision layer, occupancy map
   - `astar(start, goal, rules)` — finds shortest path with Manhattan heuristic
   - `PathResult` tagged union: `{ ok: true; value: { path, cost } } | { ok: false; error }`

3. **Dijkstra reachable set** (`reachable.ts`)
   - `reachable(start, budget, rules)` — all free cells within cost budget
   - `ReachableResult` tagged union: `{ ok: true; value: { cells, start, budget, totalReachable } } | { ok: false; error }`

All types are readonly, immutable, deterministic, and never throw. All operations are headless-testable with zero DOM, React, or renderer imports.

## Capabilities

### New Capabilities

- **grid**: Pure kernel operations for integer-grid navigation, pathfinding (A*), and reachability (Dijkstra) on orthogonal 4-way grids. Deterministic output, immutable inputs, tagged-union results. Base 1 MP per cell, no terrain costs in MVP.

## Impact

**Code:**

- `packages/kernel/src/grid/cell.ts`, `astar.ts`, `reachable.ts`, `index.ts` (404 lines)
- `packages/kernel/src/index.ts` — added grid exports
- `packages/kernel/test/grid.test.ts`, `grid-fixtures.ts` (589 lines)

**APIs:**

- Kernel exports: `Cell`, `GridBounds`, `cellInBounds`, `cellIndex`, `neighbors`, `GridRules`, `PathResult`, `astar`, `ReachableResult`, `reachable`

**Tests:**

- 32+ fixture-driven test cases covering clear paths, obstacles, bounds, occupancy, determinism, error handling

**Out of Scope:**

- Movement operations (`computeMovementRange`, `spendMpToMove`) — implemented in SUF-6, not here
- Line-of-sight computation — ADR-002 F3 (Supercover LoS)
- Map parsing and content registry — ADR-002 F4
- Terrain costs, diagonal movement, special abilities — MVP scope fixed at 1 MP per cell, 4-way only
