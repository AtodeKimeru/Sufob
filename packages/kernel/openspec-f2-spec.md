# grid Specification

## Purpose

The grid capability provides deterministic, pure-TypeScript primitives for spatial logic on orthogonal 4-way grids. All operations are integer-only, immutable, headless-testable, and never throw. The capability implements ADR-002 §2.1 D1 (Logical grid), §2.5 D5 (Pathfinding), and §2.7 D7 (Determinism).

## Requirements

### Requirement: Cell type and GridBounds

The kernel SHALL provide integer cell coordinates and grid dimensions as immutable types.

#### Scenario: Cell has integer x and y coordinates

- **GIVEN** a cell object
- **WHEN** the kernel creates or accesses the cell
- **THEN** both x and y are integers, and both fields are readonly

#### Scenario: GridBounds has positive width and height

- **GIVEN** a grid bounds object
- **WHEN** the kernel creates or validates bounds
- **THEN** width and height are positive safe integers (at most 256 each per ADR-002 D1)

#### Scenario: cellInBounds validates coordinate range

- **GIVEN** a cell and bounds
- **WHEN** the kernel tests if the cell is in bounds
- **THEN** it returns true if 0 ≤ x < width AND 0 ≤ y < height, false otherwise

#### Scenario: cellIndex converts cell to row-major storage index

- **GIVEN** a cell and bounds
- **WHEN** the kernel computes the linear index
- **THEN** it returns i = y * width + x

#### Scenario: neighbors returns orthogonal adjacent cells in order

- **GIVEN** a cell
- **WHEN** the kernel computes orthogonal neighbors
- **THEN** it returns [N, E, S, W] in that order, unfiltered by bounds

---

### Requirement: A* pathfinding

The kernel SHALL find the shortest path from start to goal on a 4-way orthogonal grid using A* with Manhattan distance heuristic.

#### Scenario: A* finds clear path and reports cost

- **GIVEN** start (0,0), goal (3,0), clear 5×5 grid
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: true, value: { path: [(0,0), (1,0), (2,0), (3,0)], cost: 3 } }`

#### Scenario: A* returns cost 0 path when start equals goal

- **GIVEN** start = goal = (2,2)
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: true, value: { path: [(2,2)], cost: 0 } }` before any blocked/occupancy checks

#### Scenario: A* navigates around obstacles

- **GIVEN** start (0,1), goal (4,1), collision at (2,1)
- **WHEN** the kernel computes shortest path
- **THEN** it returns a valid path with cost > 4 (must go around)

#### Scenario: A* rejects out-of-bounds start

- **GIVEN** start (-1,0), 5×5 grid
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: false, error: "start cell is out of bounds" }`

#### Scenario: A* rejects out-of-bounds goal

- **GIVEN** goal (5,2), 5×5 grid
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: false, error: "goal cell is out of bounds" }`

#### Scenario: A* rejects goal blocked by collision

- **GIVEN** goal (2,2) with collision[12]=1
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: false, error: "unreachable" }`

#### Scenario: A* rejects goal occupied by other combatant

- **GIVEN** goal (2,2) occupied by another combatant
- **WHEN** the kernel computes shortest path
- **THEN** it returns `{ ok: false, error: "unreachable" }`

#### Scenario: A* allows start cell to be occupied

- **GIVEN** start (0,0) occupied (by the mover), goal (2,0)
- **WHEN** the kernel computes shortest path
- **THEN** it returns a valid path including start

#### Scenario: A* uses deterministic (cost, y, x) ordering for ties

- **GIVEN** multiple equal-cost paths from start to goal
- **WHEN** the kernel computes shortest path
- **THEN** running the same query twice returns identical path (same cells in same order)

---

### Requirement: Dijkstra reachable set

The kernel SHALL compute all reachable free cells within a cost budget using Dijkstra (A* with heuristic h=0).

#### Scenario: Reachable set includes start at cost 0

- **GIVEN** start (0,0), budget 10, clear grid
- **WHEN** the kernel computes reachable cells
- **THEN** result includes (0,0) as the first cell with cost 0

#### Scenario: Reachable set respects budget constraint

- **GIVEN** start (2,2), budget 1, clear 5×5 grid
- **WHEN** the kernel computes reachable cells
- **THEN** result includes only start and its 4 orthogonal neighbors (5 cells total)

#### Scenario: Reachable set is sorted by (cost, y, x)

- **GIVEN** start (0,0), budget 5, clear grid
- **WHEN** the kernel computes reachable cells
- **THEN** cells are sorted by cost ascending, then y ascending, then x ascending

#### Scenario: Reachable set excludes blocked cells

- **GIVEN** collision at (1,0), start (0,0), budget 5
- **WHEN** the kernel computes reachable cells
- **THEN** result does not include (1,0)

#### Scenario: Reachable set excludes occupied cells

- **GIVEN** cell (1,0) occupied by another combatant, start (0,0)
- **WHEN** the kernel computes reachable cells
- **THEN** result does not include (1,0), but includes other neighbors

#### Scenario: Reachable set rejects negative budget

- **GIVEN** budget -1
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "budget must be positive" }`

#### Scenario: Reachable set rejects zero budget

- **GIVEN** budget 0
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "budget must be positive" }`

#### Scenario: Reachable set rejects non-integer budget

- **GIVEN** budget 3.5
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "budget must be an integer" }`

#### Scenario: Reachable set rejects unsafe integer budget

- **GIVEN** budget > MAX_SAFE_INTEGER
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "budget must be a safe integer" }`

#### Scenario: Reachable set rejects infinite budget

- **GIVEN** budget Infinity
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "budget must be finite" }`

#### Scenario: Reachable set rejects out-of-bounds start

- **GIVEN** start (-1,0)
- **WHEN** the kernel computes reachable cells
- **THEN** it returns `{ ok: false, error: "start cell is out of bounds" }`

#### Scenario: Reachable set results are deterministic

- **GIVEN** start (0,0), budget 5
- **WHEN** the kernel computes reachable cells twice
- **THEN** both runs return identical cell arrays in identical order

---

### Requirement: Deterministic integer-only grid operations

All grid operations SHALL produce deterministic output from deterministic input, with no floating-point values, ambient state, or iteration-order dependence.

#### Scenario: Path costs are integers

- **GIVEN** any valid A* query
- **WHEN** the kernel returns a path
- **THEN** the cost is an integer (sum of step costs, 1 per cell in MVP)

#### Scenario: Cell coordinates are integers

- **GIVEN** any cell from neighbors() or reachable results
- **WHEN** the kernel returns the cell
- **THEN** both x and y are integers

#### Scenario: No Math.random in grid operations

- **GIVEN** grid source code
- **WHEN** linting checks for Math.random
- **THEN** no calls to Math.random are found in grid source

#### Scenario: No Date operations in grid operations

- **GIVEN** grid source code
- **WHEN** linting checks for Date.now or new Date
- **THEN** no calls are found in grid source

#### Scenario: Reachable set results are identical on repeated queries

- **GIVEN** same start, budget, and grid rules
- **WHEN** the kernel computes reachable cells twice in one process
- **THEN** both results are bytewise identical (same order, same values)
