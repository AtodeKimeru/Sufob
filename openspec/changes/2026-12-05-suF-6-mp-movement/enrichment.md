# Enrichment: SUF-6 — Spend MP to move, with visible range

## Original

**Jira:** SUF-6  
**Status:** En curso (In Progress)  
**Assignee:** ivan camilo barragan echavarria  
**Priority:** Highest  
**Labels:** combat  

**Description:**
> As a player, I want to move with MP cost and see my range so that I can plan turns.

**Acceptance Criteria:**
- GIVEN it is my turn
- WHEN I select a cell in range
- THEN MP is consumed and the character moves to the cell.

**Design Decision:** Fixed 3 MP base, 1 MP per cell, 4-directional (SP-03/SP-05).

---

## Enhanced

### Problem Statement

The player character must be able to spend Movement Points (MP) to move across the combat grid, with the movement range made visible before committing. MP is a per-turn resource (replenished at turn start). Movement is 4-directional on a square orthogonal grid at 1 MP per cell, with a base of 3 MP per turn. The kernel must expose pure operations to compute the reachable set (visible range) and to execute a move consuming MP.

### Functional Requirements

| ID | Requirement | Source |
|----|-------------|--------|
| FR-13.1 | Each combatant has MP available at the start of their turn. | PRD FR-13 |
| FR-13.2 | MP is spent to move the combatant across the combat grid. | PRD FR-13 |
| FR-13.3 | Movement is constrained by MP and by grid geometry / obstacles. | PRD FR-13 |
| FR-13.4 | MP is replenished at the start of each combatant's turn. | PRD FR-13 |
| FR-13.5 | The player must see the current MP value and movement range before committing to a move. | PRD FR-13 |
| FR-15.1 | The player can move the character on the combat grid, spending MP. | PRD FR-15 |
| FR-15.2 | Each cell entered costs MP; movement is blocked if insufficient MP or if the path is obstructed. | PRD FR-15 |
| FR-15.3 | Movement range is highlighted or otherwise made visible to the player before committing. | PRD FR-15 |

### Design Decisions (from SUF-6 ticket + ADR-002)

| Decision | Value | Source |
|----------|-------|--------|
| Base MP per turn | 3 | SUF-6 ticket design decision |
| MP cost per cell entered | 1 MP | SUF-6 ticket design decision |
| Movement directions | 4-way only (N, E, S, W); no diagonal | SUF-6 ticket + ADR-002 D1 |
| Grid geometry | Square orthogonal, integer `(x, y)` cells | ADR-002 D1 |
| Neighbour order | N, E, S, W | ADR-002 D1 |
| Step cost | 1 MP per orthogonal step; no terrain cost in MVP | ADR-002 D1 |
| Occupancy | At most one combatant per cell | ADR-002 D1 |
| MP per turn | Fixed at 3 (not scaled by stats/level in MVP) | SUF-6 ticket |

### Kernel Operations to Implement

Two pure kernel operations are needed:

#### 1. `computeMovementRange(startCell, mpBudget, gridRules) → MovementRangeResult`

Computes the set of cells reachable within the MP budget using Dijkstra with step cost 1. This is the "visible range" the player sees before committing.

- Input: `startCell: { x, y }`, `mpBudget: number` (positive safe integer), `gridRules` (collision layer, bounds, occupancy)
- Output: `{ ok: true, value: { reachableCells: Cell[], startCell, mpBudget, totalReachable: number } }` or `{ ok: false, error: string }`
- Reachable set includes the start cell at cost 0
- Only free (non-colliding, unoccupied except start) cells are included
- Cells with path cost `g <= mpBudget` are included
- Sorted by `(g, y, x)` for deterministic ordering
- Validates: mpBudget must be a positive finite safe integer; startCell must be in bounds

#### 2. `spendMpToMove(character, startCell, targetCell, mpBudget, gridRules) → MoveResult`

Executes a move from `startCell` to `targetCell`, spending MP equal to the path cost.

- Input: `character: Character`, `startCell: { x, y }`, `targetCell: { x, y }`, `mpBudget: number`, `gridRules`
- Output: `{ ok: true, value: { character: Character & { currentMp: number }, position: Cell, mpSpent: number, remainingMp: number, path: Cell[] } }` or `{ ok: false, error: string }`
- Validates target cell is within the reachable set (computed via Dijkstra)
- Validates target cell is not blocked by collision or occupied by another combatant
- Deducts path cost from MP budget
- Returns updated character with `currentMp` reduced, new position, and path taken
- Never mutates input character; returns a new character instance
- Never throws

### Character Fields to Add

The `Character` type (`packages/kernel/src/character/character.ts`) currently has no MP field. Add:

| Field | Type | Description |
|-------|------|-------------|
| `currentMp` | `number` | MP remaining in current turn (replenished to base at turn start) |

No other character fields change. All existing fields remain readonly and immutable.

### Files to Modify / Create

| Path | Action | Purpose |
|------|--------|---------|
| `packages/kernel/src/character/character.ts` | Edit | Add `currentMp: number` field to `Character` interface |
| `packages/kernel/src/movement/movement.ts` | Create | `computeMovementRange` and `spendMpToMove` pure functions |
| `packages/kernel/src/index.ts` | Edit | Export `computeMovementRange`, `spendMpToMove`, and types |
| `packages/kernel/test/movement.test.ts` | Create | Fixture-driven tests for movement operations |
| `fixtures/movement/range.json` | Create | Movement range fixture cases |
| `fixtures/movement/spend-mp.json` | Create | MP spending fixture cases |
| `openspec/changes/2026-12-05-suF-6-mp-movement/proposal.md` | Create | OpenSpec proposal |
| `openspec/changes/2026-12-05-suF-6-mp-movement/design.md` | Create | OpenSpec design |
| `openspec/changes/2026-12-05-suF-6-mp-movement/specs/movement/spec.md` | Create | OpenSpec spec delta |
| `openspec/changes/2026-12-05-suF-6-mp-movement/tasks.md` | Create | OpenSpec tasks |

### Prerequisites / Dependencies

ADR-002 F2 (grid types, A* pathfinding, reachable set) is listed as a follow-up task and is **not yet implemented**. The movement operations depend on:

- `Cell` type: `{ x: number; y: number }` with integer fields
- Grid bounds and collision layer (`Uint8Array` where 1 = blocks movement)
- A* / Dijkstra reachable set computation with budget
- Occupancy check (at most one combatant per cell)

These grid primitives must exist before `computeMovementRange` and `spendMpToMove` can be implemented. If grid code is not yet available, the movement spec delta should reference the grid contract from ADR-002 §2.5 and defer implementation until F2 lands.

### Definition of Done

#### Implementation
- [ ] `Character` interface includes `currentMp: number`
- [ ] `computeMovementRange` pure function implemented (Dijkstra reachable set)
- [ ] `spendMpToMove` pure function implemented (MP deduction + position update)
- [ ] Both functions exported from `packages/kernel/src/index.ts`
- [ ] All fields readonly; immutable-style return (no input mutation)
- [ ] Type safety: full TypeScript, zero `any`
- [ ] Determinism: no `Math.random`, `Date.now`, timers, or external state
- [ ] Kernel boundary: zero DOM, React, Node dependencies

#### Tests
- [ ] Fixture files written under `fixtures/movement/` (range.json, spend-mp.json)
- [ ] `packages/kernel/test/movement.test.ts` with fixture-driven test cases
- [ ] Each spec scenario covered by at least one test case
- [ ] Boundary cases: insufficient MP, blocked target, out-of-bounds target, occupied target, zero MP budget, start === target
- [ ] All tests pass (`pnpm test`)

#### Verification
- [ ] `pnpm verify` passes (format:check, lint, typecheck, test, check:boundaries) — twice (idempotent)
- [ ] `pnpm spec:validate` passes (fixture spec references resolve)
- [ ] Adversarial review: approved

#### Spec / Documentation
- [ ] OpenSpec change artifacts: proposal.md, design.md, specs/movement/spec.md, tasks.md
- [ ] Spec delta synced to main `openspec/specs/movement/spec.md`
- [ ] Fixtures reference canonical spec path per ADR-000 2.6
- [ ] Change archived under `openspec/changes/archive/`
- [ ] Jira SUF-6 transitioned to Done with PR link

### Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| Determinism | Same inputs always produce same output; no ambient state, clock, or random |
| Integer-only | All coordinates, costs, distances, and MP values are integers |
| Immutability | Input character and grid rules are never mutated |
| Never-throw | All invalid inputs return `{ ok: false, error: string }`; no exception path |
| Type safety | Full TypeScript; no `any`; strict null checks |
| Testability | Headless, no DOM/renderer dependency; fixture-driven |
| Performance | Dijkstra reachable set bounded by `width * height` expansions (ADR-002 D5) |

### Error Strings (normative, testable)

| Condition | Error String |
|-----------|-------------|
| MP budget is zero or negative | "MP budget must be positive" |
| MP budget is NaN or Infinity | "MP budget must be a finite integer" |
| MP budget is non-integer | "MP budget must be an integer" |
| MP budget is unsafe integer | "MP budget must be a safe integer" |
| Start cell out of bounds | "Start cell is out of bounds" |
| Target cell out of bounds | "Target cell is out of bounds" |
| Target cell blocked by collision | "Target cell is blocked" |
| Target cell occupied by another combatant | "Target cell is occupied" |
| Target cell not within MP range | "Target cell is out of movement range" |
| Insufficient MP to reach target | "Insufficient MP to reach target cell" |

### Notes

- The SUF-6 ticket references "SP-03/SP-05" in its design decision. These appear to be spec document references that may not exist yet; verify whether SP-03 and SP-05 are OpenSpec specs, story point estimates, or internal references before implementation.
- MP is a per-turn combat resource, not a persistent character attribute. `currentMp` on `Character` represents the MP remaining in the current turn; it is replenished to the base (3) at turn start by the combat turn system (outside SUF-6 scope).
- The view layer (movement range highlight) is out of scope for this kernel change; the kernel exposes the reachable set data and the view consumes it.
