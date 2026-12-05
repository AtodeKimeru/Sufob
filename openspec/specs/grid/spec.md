# grid Specification

## Purpose
Provides pure kernel operations for grid navigation, pathfinding, and reachability on a 4-directional orthogonal grid. Enables tactical combat: players and entities move with deterministic pathfinding, occupancy checking, and movement range visualization.

## Requirements

### Requirement: Cell and GridBounds types
The kernel SHALL provide Cell as an immutable value type with integer x, y coordinates (origin top-left, x increasing east, y increasing south) and GridBounds with width, height dimensions. `cellInBounds(cell, bounds)` SHALL return true only when x and y are integers and 0 <= x < width and 0 <= y < height. `cellIndex(cell, bounds)` SHALL return the exact integer y * bounds.width + x with no rounding; it does not check bounds, and callers MUST check `cellInBounds` first. `neighbors(cell)` SHALL return N, E, S, W in that order, without bounds filtering.

#### Scenario: Cell bounds validation
- **GIVEN** bounds (5, 5)
- **WHEN** cellInBounds is called with cell (2, 3)
- **THEN** result is true; cell is within [0, 5) × [0, 5)

#### Scenario: Coordinate equal to width is out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (10, 0)
- **THEN** result is false

#### Scenario: Negative coordinate is out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (-1, 0)
- **THEN** result is false

#### Scenario: Non-integer coordinates are out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (1.5, 0)
- **THEN** result is false

#### Scenario: Row-major indexing
- **GIVEN** bounds (5, 5)
- **WHEN** cellIndex is called with cell (2, 3)
- **THEN** result is 17; index = 3 * 5 + 2 (row-major formula, integer arithmetic only)

#### Scenario: 4-way neighbors
- **GIVEN** cell (2, 2)
- **WHEN** neighbors is called
- **THEN** result is [(2, 1), (3, 2), (2, 3), (1, 2)] in order (N, E, S, W)

### Requirement: A* pathfinding
The kernel SHALL compute an optimal path from start to goal using A* algorithm with Manhattan heuristic, lazy binary min-heap ordered by (f, y, x), and stale-entry skipping. Blocked cells are out-of-bounds, collision==1, or occupied by another entity (start cell exempt). Start===goal returns cost 0 path before validation.

#### Scenario: Optimal path on clear grid
- **WHEN** astar is called with start (0, 0), goal (3, 3) on a 5×5 clear grid
- **THEN** result.ok is true, path length is 7 (Manhattan distance + 1), cost is 6

#### Scenario: Path navigation around obstacle
- **WHEN** astar is called with collision at (2, 1) and start (0, 0), goal (3, 0)
- **THEN** result.ok is true, path goes around collision, cost is 4

#### Scenario: Unreachable goal
- **WHEN** astar is called with goal surrounded by collision and no entry
- **THEN** result.ok is false, result.error is "unreachable"

#### Scenario: Start equals goal
- **WHEN** astar is called with start === goal before any other checks
- **THEN** result.ok is true, path contains only start, cost is 0

#### Scenario: Deterministic tie-breaking
- **WHEN** astar is run twice with identical inputs on a grid with multiple equal-cost paths
- **THEN** both runs return identical paths, ordered by (f, y, x)

### Requirement: Dijkstra reachable set
The kernel SHALL compute all free cells reachable within an MP budget using Dijkstra (A* with h=0), comparator (cost, y, x) ascending, and same blocked predicates as A*. Result is sorted by (cost, y, x) and includes start at cost 0.

#### Scenario: Reachable set within budget
- **WHEN** reachable is called with start (2, 2), budget 2 on a 5×5 clear grid
- **THEN** result.ok is true, result.value.cells includes cells at cost 0, 1, 2, sorted and deduplicated

#### Scenario: Start included at zero cost
- **WHEN** reachable is called with budget 0
- **THEN** result.ok is true, result.value.cells contains only start at cost 0

#### Scenario: Deterministic sorting
- **WHEN** reachable returns cells with same cost (e.g., cost 1 at (1,2) and (2,1))
- **THEN** cells are sorted by (cost, y, x): [(2, 1), (1, 2)] order is preserved on repeated runs

#### Scenario: Budget validation
- **WHEN** reachable is called with budget -1, 2.5, NaN, or MAX_SAFE_INTEGER + 1
- **THEN** result.ok is false with specific error: "must be positive", "must be integer", "must be finite", "must be safe integer"

### Requirement: Error handling (pure, no exceptions)
The kernel SHALL validate all inputs and return tagged-union results (ok/error) rather than throwing. Invalid inputs return specific error strings; all error paths are testable and deterministic.

#### Scenario: Never throws on invalid input
- **WHEN** astar or reachable is called with any invalid input
- **THEN** result.ok is false and result.error is a string; no exception is thrown
