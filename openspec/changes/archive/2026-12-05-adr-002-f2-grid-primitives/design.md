# Design

## Context

ADR-002 §2.1 D1 (Logical grid) and §2.5 D5 (Pathfinding) define the normative grid contract: orthogonal 4-way movement, integer coordinates, row-major storage, A* with Manhattan heuristic and (f, y, x) ordering, Dijkstra reachable set with (cost, y, x) ordering. This change implements that contract in three modules.

## Goals / Non-Goals

**Goals:**
- Implement ADR-002 D1, D5, D7 grid primitives exactly as specified
- Provide pure, deterministic pathfinding and reachability operations
- Enable movement operations (SUF-6), line-of-sight (ADR-002 F3), and future combat rules
- Use lazy binary min-heap with total-order comparator to ensure determinism
- Validate all inputs; return tagged-union results (never throw)

**Non-Goals:**
- Line-of-sight computation (F3)
- Combat rules (Tackle/Lock, spell AoE)
- Terrain cost multipliers (future enhancement)
- Diagonal movement (by design, 4-way only)
- Path caching or optimization (MVP: compute on demand)

## Decisions

### D1: Pure Functions, Tagged Unions, Immutable Inputs

Pure functions with tagged-union results (`{ ok | error }`) rather than throwing. All inputs (Cell, GridBounds, GridRules) are immutable; no side effects.

**Rationale:** Determinism requires no ambient state; immutability ensures functions are deterministic and testable.

### D2: Lazy Binary Min-Heap with (f, y, x) Ordering

A* and Dijkstra use lazy binary min-heaps with strict comparators `(f, y, x)` and `(cost, y, x)` respectively, with no fallback to insertion order or object identity.

**Rationale:** Lazy heap avoids updating existing entries (O(log n) cheaper). Total-order comparator ensures deterministic tie-breaks across runs and processes. Stale-entry skipping on pop ensures each cell expands at most once.

### D3: Start Cell Exempt from Occupancy Check

A* and Dijkstra allow the start cell to be occupied (mover stands there) but reject goals or intermediate cells occupied by other entities.

**Rationale:** Only one mover occupies any cell; the start is their current location. Goals and paths cannot go through occupied cells (blocked).

### D4: Manhattan Heuristic for A*

Heuristic `h(x, y) = |x - goalX| + |y - goalY|` is admissible and consistent for 4-way movement with unit step cost.

**Rationale:** Standard, proven, optimal for orthogonal grids. Consistent heuristic guarantees A* optimality with lazy heap.

### D5: Dijkstra for Reachable Set

Reachable set uses Dijkstra (A* with h=0) rather than BFS to share heap implementation and comparator with A*.

**Rationale:** Consistency; both algorithms use same (cost, y, x) ordering. Future terrain costs can be added without changing algorithm structure.

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| Non-determinism from insertion order or floating-point | Total-order comparator, integer-only arithmetic, no Math.random |
| Lazy heap memory overhead (stale entries remain) | Acceptable for MVP maps (≤ 256×256); can optimize later |
| Heuristic misestimation on large maps | Manhattan is admissible; A* is still optimal (just slower) |
| Grid occupancy not checked for static obstacles | Collision layer handles static; occupancy is dynamic entities only |

## Open Questions

None. ADR-002 §2.1 D1 and §2.5 D5 are definitive; implementation is straightforward.
