# Design

## Context

See proposal.md for motivation. The kernel currently has a Character type without MP fields, and no movement operations. The grid contract is defined in ADR-002 §2.5 (D5 Pathfinding) and §2.1 (D1 Logical grid): 4-directional orthogonal grid, integer `(x, y)` cells, 1 MP per step, A*/Dijkstra pathfinding with `(cost, y, x)` ordering.

This change adds:
1. `currentMp: number` field to Character
2. `computeMovementRange` — pure Dijkstra function returning reachable cells within MP budget
3. `spendMpToMove` — pure function validating and executing a move with MP deduction

Both functions follow the `awardXp` pattern from SUF-4: tagged-union results, immutable inputs, deterministic, never throw.

## Goals / Non-Goals

**Goals:**
- Provide pure, deterministic kernel operations for movement logic that tests can verify without a view layer
- Compute movement range (visible to player before committing) using Dijkstra with integer step cost and `(cost, y, x)` ordering per ADR-002 D5
- Execute moves atomically: validate target is in range, deduct MP, return updated character immutably
- Error handling via tagged unions (ok/error) with normative error strings per enrichment.md
- Type safety: full TypeScript, no `any`, readonly fields on Character

**Non-Goals:**
- Grid primitives (Cell, GridBounds, A*, Dijkstra reachable set algorithm) — these are ADR-002 F2 and must exist before this change can implement
- MP replenishment at turn start — belongs to combat turn system (outside this change)
- View layer (movement range highlight, input mapping) — kernel only
- Terrain costs, special movement types, diagonal steps — MVP only: 1 MP per orthogonal cell, 4-way only
- Save/load of MP state — `currentMp` field exists but its persistence is owned by the save system

## Decisions

### D1: Pure functions with tagged-union results

**Decision:** `computeMovementRange` and `spendMpToMove` are pure functions returning `{ ok: true, value: T } | { ok: false, error: string }` rather than throwing or returning nullable values.

**Rationale:**
- Determinism: no ambient state, no side effects, same inputs always produce same output
- Testability: error paths are testable without try/catch
- Consistency: follows `awardXp` pattern established in SUF-4, reducing cognitive load
- Boundary clarity: kernel operations have no side effects visible to callers

**Alternatives considered:**
- Exceptions: rejected because kernel must never throw; determinism requires pure functions
- Nullable values: rejected because caller must distinguish "unreachable" (error) from "empty set" (valid edge case with 0 budget)

---

### D2: Dijkstra reachable set for movement range

**Decision:** `computeMovementRange` uses Dijkstra algorithm (A* with heuristic h=0) to compute all free cells reachable within an MP budget, sorted by `(cost, y, x)`.

**Rationale:**
- ADR-002 D5 specifies Dijkstra for the movement-range overlay; this change implements that contract
- `(cost, y, x)` ordering ensures deterministic results for tests and replay
- Lazy binary min-heap with `(cost, y, x)` comparator and stale-entry skipping avoids tie-breaking issues
- Complexity O(width * height * log(width * height)) is acceptable for MVP maps (256×256 max per ADR-002 D1)

**Alternatives considered:**
- BFS: also optimal on unit costs, but Dijkstra's heap shares implementation with A* pathfinding (D5)
- Breadth-first enumeration: rejected because we need a priority queue for future terrain costs

---

### D3: Character MP field is part of turn state, not persistent

**Decision:** `currentMp` is a field on Character but is transient within a combat turn; it is set to base (3) at turn start by the combat system (outside this change) and updated by movement operations.

**Rationale:**
- MP is a per-turn resource: replenished each turn, spent on moves within that turn
- Character type itself is immutable; updates only occur via operations that return new Character
- Save/load of MP state is owned by the save system (ADR-003); this change only defines the field

**Alternatives considered:**
- Stateful Character with mutable MP: rejected because kernel enforces immutability
- No MP field on Character, passed as argument: rejected because specs require Character.currentMp as a testable, queryable field for the view layer

---

### D4: Input validation with normative error strings

**Decision:** Both operations validate inputs first and return specific error strings matching the enrichment.md table:
- "MP budget must be positive" (zero or negative)
- "MP budget must be a finite integer" (NaN or Infinity)
- "MP budget must be an integer" (non-integer)
- "MP budget must be a safe integer" (> MAX_SAFE_INTEGER)
- "Start cell is out of bounds" (startCell outside map)
- "Target cell is blocked" (collision[i] == 1)
- "Target cell is occupied" (another combatant on target, unless target == startCell)
- "Target cell is out of movement range" (not reachable with given budget)

**Rationale:**
- Error strings are testable without reaching implementation details
- Normative text in enrichment.md becomes a contract that fixtures can verify
- Prevents silent failures or generic error messages

**Alternatives considered:**
- Throwing: rejected; kernel must never throw
- Generic error messages: rejected; tests require precise conditions

---

### D5: Grid primitives are a separate change (ADR-002 F2)

**Decision:** This change assumes grid types (Cell, GridBounds, occupancy, collision layer, A*/Dijkstra) exist and are provided via a `gridRules` parameter. If grid code is not ready, `computeMovementRange` and `spendMpToMove` signatures are defined but implementations defer to grid functions that must be called.

**Rationale:**
- ADR-002 F2 is the prerequisite; it owns Cell types, collision layer structure, and pathfinding algorithms
- Separating grid (F2) from movement (SUF-6) allows both to be reviewed independently
- If grid lands late, movement operations can be stubbed pending F2

**Alternatives considered:**
- Inline all grid logic in movement functions: rejected because ADR-002 owns the grid contract
- Block SUF-6 until F2 is done: grid code should be prioritized, but specs can be written in parallel

---

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| Grid primitives (F2) not ready when implementation starts | Implementation is blocked until F2 merges. Plan: kernel-developer coordinates with simulation-architect; F2 is high-priority blocker. |
| MP budget validation overhead on every move | Validation cost is negligible (< 1ms per call on MVP maps). Determinism requires upfront validation; no shortcuts. |
| `currentMp` field without visibility into replenishment logic | Field exists and is queryable, but replenishment is owned by combat turn system. Tests mock `maxMp` and replenishment outside this scope. |
| Dijkstra reachable set computation on every call, not cached | Caching is a view/UI concern (highlight recomputed only on player input, not every frame). Kernel is headless; callers cache if needed. |
| A*/Dijkstra implementation may contain bugs | Mitigated by fixture-driven tests from ADR-002 D5 contract. Adversarial review checks implementation against specs. |

---

## Open Questions

None. The spec, grid contract (ADR-002), and enrichment document resolve all design questions. Implementation can proceed once F2 grid primitives land.
