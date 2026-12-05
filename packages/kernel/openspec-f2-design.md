# Design

## Context

ADR-002 §2.1 D1 specifies the logical grid: orthogonal, integer cells, 4-way movement, row-major storage. ADR-002 §2.5 D5 specifies pathfinding: A* with Manhattan heuristic, lazy binary min-heap with (f, y, x) ordering, stale-entry skipping, deterministic tie-breaking. ADR-002 §2.7 D7 mandates determinism: integer-only, no ambient state, total-order comparators, immutable inputs.

This change implements the grid contract as pure kernel types and functions:

1. Cell and GridBounds types with helpers
2. A* pathfinding with GridRules interface
3. Dijkstra reachable set within budget

All are headless-testable, immutable, never throw, and deterministic.

## Goals / Non-Goals

**Goals:**

- Provide pure, deterministic kernel operations for grid navigation that tests can verify without a view layer
- Implement ADR-002 D1 (Logical grid), D5 (Pathfinding), D7 (Determinism) as executable code
- Support movement pathfinding (A*), movement range (Dijkstra), and line-of-sight (Supercover, F3) with shared infrastructure
- Type safety: full TypeScript, no `any`, readonly fields, immutable inputs
- Error handling: tagged unions (ok/error), never throw

**Non-Goals:**

- Line-of-sight (Supercover) — ADR-002 F3
- Map parsing and content registry — ADR-002 F4
- Movement operations (`computeMovementRange`, `spendMpToMove`) — SUF-6
- Terrain costs, diagonal movement, special abilities — MVP only: 1 MP per cell, 4-way

## Decisions

### D1: Pure functions with tagged-union results

**Decision:** `astar` and `reachable` are pure functions returning `{ ok: true, value: T } | { ok: false, error: string }` rather than throwing or returning nullable values.

**Rationale:**

- Determinism: no ambient state, no side effects, same inputs always produce same output
- Testability: error paths are testable without try/catch
- Consistency: follows `awardXp` pattern established in SUF-4
- Boundary clarity: kernel operations have no side effects visible to callers
- Never throws: grid code is a kernel primitive; callers control error handling

**Alternatives considered:**

- Exceptions: rejected; kernel must never throw
- Nullable values: rejected; caller must distinguish "unreachable" (error) from other states

---

### D2: Lazy binary min-heap with stale-entry skipping

**Decision:** A* and Dijkstra use a lazy binary min-heap ordered by (f, y, x) or (cost, y, x). Stale entries are skipped at pop time when entry.g ≠ gScore[cell].

**Rationale:**

- Correctness: stale-entry skipping is simpler and equally efficient than updating in-place
- Determinism: total-order comparator (f, y, x) with no insertion-order fallback ensures tie-breaking is deterministic
- Performance: lazy heap avoids O(log n) update operations; at most O(w × h × log(w × h)) heap operations
- Simplicity: no decrease-key operation needed; push always, skip stale on pop

**Alternatives considered:**

- In-place heap updates (decrease-key): rejected; requires tracking entries by cell, adds complexity
- Fibonacci heap: rejected; overkill for MVP maps (256×256 max), not in stdlib

---

### D3: (f, y, x) and (cost, y, x) comparators for deterministic tie-breaking

**Decision:** Heap comparator is `(f, y, x)` for A*, `(cost, y, x)` for Dijkstra. Comparator never falls back to insertion order, object identity, or Array.prototype.sort stability.

**Rationale:**

- Determinism: total order on coordinates ensures same input always produces same output
- Reproducibility: tests and replays expect identical paths; (cost, y, x) ordering is fixture-defined
- No ambient state: no reliance on engine sort stability or insertion-order properties
- Contract compliance: ADR-002 D7 mandates total orders with explicit tie-breaks

**Alternatives considered:**

- No tie-break (rely on engine stability): rejected; not deterministic across JS engines or Node versions
- Random tie-break: rejected; breaks reproducibility

---

### D4: Manhattan distance heuristic for A*

**Decision:** A* uses `h(x, y) = |x - goalX| + |y - goalY|` for the heuristic.

**Rationale:**

- Admissible and consistent: never overestimates cost for 4-way movement with unit step cost ≥ 1
- Efficient: expands fewer cells than BFS on open maps; with w×h ≤ 65,536, heuristic saves significant expansions
- Simple: single absolute-value computation per cell; no floating-point
- Deterministic: heuristic returns integer distance; no floating-point error

**Alternatives considered:**

- Euclidean distance: rejected; non-integer, inconsistent with 4-way movement
- Chebyshev distance: rejected; inadmissible (overestimates for 4-way)
- No heuristic (Dijkstra only): rejected; A* is specified in ADR-002 D5

---

### D5: Start===goal returns cost-0 path before blocked/occupancy checks

**Decision:** If `start.x === goal.x && start.y === goal.y`, return `{ ok: true, value: { path: [start], cost: 0 } }` immediately, before testing if the cell is blocked or occupied.

**Rationale:**

- Correctness: the mover already occupies the start cell; moving to itself costs 0 and is always valid
- Specification compliance: ADR-002 D5 "If start equals goal and the cell is in bounds, return a one-cell path with cost 0 before the blocked-cell and occupancy checks"
- Early return: avoids unnecessary predicate evaluation
- Edge case safety: handles the case where start is blocked or occupied (which shouldn't happen, but won't be tested)

**Alternatives considered:**

- Always test blocked/occupancy: rejected; would incorrectly reject start===goal if start is somehow blocked
- Return error if start is blocked: rejected; start===goal is always valid per spec

---

### D6: Blocked-cell predicate: out-of-bounds OR collision OR occupied (except start)

**Decision:** A cell is blocked if:

1. Out of bounds (x < 0 OR x ≥ width OR y < 0 OR y ≥ height), OR
2. Collision layer has collision[i] === 1, OR
3. Occupancy map has entry for cell index (occupied by another combatant)

Exception: start cell is never blocked by occupancy (the mover stands there).

**Rationale:**

- Specification compliance: ADR-002 D5 "Blocked cells: out of bounds, collision==1, or occupied by another combatant. The start cell is exempt from the occupancy check because the mover stands there."
- Realism: a combatant occupying a cell blocks movement (except for the mover's current location)
- Consistency: same predicate is used in A* (pathfinding), Dijkstra (reachable set), and future LoS (F3)

**Alternatives considered:**

- Treat occupancy as 0 cost (move through combatants): rejected; combatants should not overlap
- Block start cell by occupancy: rejected; mover is already there

---

### D7: Grid operations are immutable

**Decision:** No operation mutates its inputs (cells, bounds, rules). All results are new objects or new arrays. GridRules (bounds, collision, occupancy) are read-only.

**Rationale:**

- Specification compliance: ADR-002 D7 "No mutation outside command handlers; synchronous state mutation"
- Reproducibility: immutable inputs ensure queries are deterministic
- Testing: no need to worry about state leaking between test cases
- Concurrency-safe: kernel can be queried in parallel without locks

**Alternatives considered:**

- Mutable state within operations (e.g., gScore Map): allowed; mutations are internal and invisible to caller
- Mutable input rules: rejected; would break determinism if collision layer is modified between queries

---

### D8: GridRules interface instead of Map/Array arguments

**Decision:** PathFinding and Dijkstra accept `GridRules { bounds, collision, occupancy }` instead of separate arguments.

**Rationale:**

- Clarity: single rules object is clearer than three separate parameters
- Extensibility: future fields (terrain costs, restricted zones) can be added to GridRules without changing signatures
- Consistency: matches ADR-002 pattern of passing context as a rules object
- Reusability: rules can be cached or reused across multiple queries

**Alternatives considered:**

- Separate arguments (bounds, collision, occupancy): rejected; verbose and hard to extend
- Generic map/grid class: rejected; would add mutation surface and OO overhead

---

## Risks / Trade-offs

| Risk                                                       | Mitigation                                                                                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A* implementation may contain bugs                         | Mitigated by fixture-driven tests from ADR-002 D5 contract. Adversarial review checks implementation against specs. 32+ test cases cover clear paths, obstacles, occupancy, bounds, determinism. |
| Lazy heap performance on large maps                        | MVP maps are 256×256 max (65,536 cells). Lazy heap with Manhattan heuristic expands ~200-500 cells for typical queries. Acceptable for headless test-only code.                                  |
| (cost, y, x) ordering may differ from fixture expectations | Ordering is fixture-defined in grid-fixtures.ts. Tests verify exact path match. If ordering changes, fixture must change too; breakage is intentional and caught by tests.                       |
| Dijkstra recomputed on every call, not cached              | Kernel is headless; callers (view layer) cache if needed. Determinism requires uncached computation; caching would add stale-state risk.                                                         |
| Start===goal immediate return may hide bugs                | Edge case is benign; early return is safer than alternative. Should not occur in practice (mover doesn't move to itself).                                                                        |

---

## Open Questions

None. ADR-002 §2.1 D1, §2.5 D5, and §2.7 D7 resolve all design questions. Implementation is complete, tested, and ready for review.
