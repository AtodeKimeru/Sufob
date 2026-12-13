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

### Requirement: Supercover Line of Sight
The kernel SHALL provide pure integer line-of-sight queries between two cells using the `blocksLoS` layer, with a configurable corner policy, returning a visibility result and an optional ordered visited-cell trace.

#### Scenario: Strict corner passes when both adjacent cells are clear
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) on a clear 3×3 grid with `cornerPolicy: 'strict'`
- **THEN** `visible` is true and `ok` is true

#### Scenario: Strict corner fails when one adjacent cell blocks sight
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0) and `cornerPolicy: 'strict'`
- **THEN** `visible` is false and `ok` is true

#### Scenario: Lenient corner passes when at least one adjacent cell is clear
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0), cell (0, 1) clear, and `cornerPolicy: 'lenient'`
- **THEN** `visible` is true

#### Scenario: Lenient corner fails when both adjacent cells block sight
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0) and (0, 1), and `cornerPolicy: 'lenient'`
- **THEN** `visible` is false

#### Scenario: Visibility is symmetric under endpoint swap
- **WHEN** `hasLineOfSight(A, B)` and `hasLineOfSight(B, A)` are called with identical inputs on any map and either corner policy
- **THEN** both calls return the same `visible` value

#### Scenario: The (2, 1) displacement takes three loop iterations
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 1) on a clear grid
- **THEN** the traversal performs exactly three iterations before reaching the target

#### Scenario: Out-of-bounds endpoints are blocked
- **WHEN** either `from` or `to` is outside `blocksLoS` bounds
- **THEN** `visible` is false and `ok` is false

#### Scenario: Same cell is visible
- **WHEN** `from` equals `to`
- **THEN** `visible` is true and the trace contains only that cell

#### Scenario: A blocking target is visible
- **WHEN** the target cell has `blocksLoS` set and all earlier cells on the ray are clear
- **THEN** `visible` is true

#### Scenario: A blocking cell before the target blocks the line
- **WHEN** a cell strictly between `from` and `to` has `blocksLoS` set
- **THEN** `visible` is false

#### Scenario: The origin cell is exempt from the sight test
- **WHEN** the origin cell has `blocksLoS` set and all subsequent cells on the ray are clear
- **THEN** `visible` is true

#### Scenario: The trace contains integer coordinates only
- **WHEN** `hasLoSTrace` returns a trace
- **THEN** every cell in the trace has integer `x` and `y`

#### Scenario: Repeated calls are deterministic
- **WHEN** `hasLineOfSight` is called twice with identical inputs
- **THEN** both calls return identical results


### Requirement: Tiled JSON Map Rules Parsing (parseTiledMap)
The kernel SHALL provide `parseTiledMap(raw: unknown): ParseTiledMapResult` converting a parsed Tiled JSON map structure into `MapRules` or returning a typed error. The parser MUST validate dimensions (width and height in `[1, 256]`), custom properties (`mapId` slug, `mapClass`), tile layers (`ground`, `collision`, `los`), and object layers (`exits`, and on combat maps `spawns-team-a` and `spawns-team-b`). The parser SHALL be pure, never perform I/O, and never throw.

#### Scenario: Valid combat map parsing succeeds
- **GIVEN** a valid Tiled JSON structure for a combat map with ground, collision, los, exits, spawns-team-a, and spawns-team-b
- **WHEN** `parseTiledMap(json)` is called
- **THEN** it returns `{ ok: true, value: MapRules }` with dense Uint8Array buffers and sorted exits and spawns

#### Scenario: Valid overworld map parsing succeeds with empty spawns
- **GIVEN** a valid Tiled JSON structure for an overworld map with ground, collision, los, and exits, but no spawn layers
- **WHEN** `parseTiledMap(json)` is called
- **THEN** it returns `{ ok: true, value: MapRules }` with empty `teamASpawns` and `teamBSpawns` arrays

#### Scenario: Non-object or null root is rejected
- **WHEN** `parseTiledMap(null)` or `parseTiledMap("string")` is called
- **THEN** it returns `{ ok: false, error: { code: "invalid-map-structure" } }` without throwing

#### Scenario: Dimensions exceeding 256 or non-positive are rejected
- **WHEN** `parseTiledMap(json)` is called with `width: 257` or `height: 0`
- **THEN** it returns `{ ok: false, error: { code: "invalid-map-dimensions" } }`

#### Scenario: Missing or malformed mapId property is rejected
- **WHEN** `parseTiledMap(json)` is called where `mapId` is missing or contains invalid characters (e.g. `Map_1` or uppercase)
- **THEN** it returns `{ ok: false, error: { code: "invalid-map-property" } }`

#### Scenario: Missing or invalid mapClass property is rejected
- **WHEN** `parseTiledMap(json)` is called where `mapClass` is `"dungeon"` or missing
- **THEN** it returns `{ ok: false, error: { code: "invalid-map-property" } }`

#### Scenario: Missing required layers are rejected
- **WHEN** `parseTiledMap(json)` is called for a combat map missing `spawns-team-a`
- **THEN** it returns `{ ok: false, error: { code: "missing-required-layer" } }`

#### Scenario: Tile layer with non-integer or wrong data length is rejected
- **WHEN** `parseTiledMap(json)` is called where collision `data.length !== width * height` or contains floats
- **THEN** it returns `{ ok: false, error: { code: "invalid-layer-data" } }`

#### Scenario: Flip flags on collision and los layers are masked with 0x0FFFFFFF
- **GIVEN** collision data with GID `0x80000001` (flipped tile)
- **WHEN** `parseTiledMap(json)` is called
- **THEN** the tile is recognized as non-zero and stored as `1` in the `collision` Uint8Array

#### Scenario: Template objects are strictly rejected
- **WHEN** an object layer contains an object with a `template` property
- **THEN** it returns `{ ok: false, error: { code: "template-objects-forbidden" } }`

#### Scenario: Non-point objects on object layers are rejected
- **WHEN** an exit or spawn object has `point: false` or non-zero width/height
- **THEN** it returns `{ ok: false, error: { code: "non-point-object" } }`

#### Scenario: Object point coordinates are converted via floor division
- **GIVEN** an exit object with `x: 35.8` and `y: 64.1` on a map with `tilewidth: 32` and `tileheight: 32`
- **WHEN** `parseTiledMap(json)` is called
- **THEN** the trigger cell is set to integer `(1, 2)`

#### Scenario: Out-of-bounds object coordinates are rejected
- **WHEN** an exit or spawn object resolves to a cell outside `[0, width)` or `[0, height)`
- **THEN** it returns `{ ok: false, error: { code: "object-out-of-bounds" } }`

#### Scenario: Duplicate cells on the same object layer are rejected
- **WHEN** two spawn points on `spawns-team-a` resolve to the exact same cell `(x, y)`
- **THEN** it returns `{ ok: false, error: { code: "duplicate-cell-in-layer" } }`

#### Scenario: Overlapping spawn cells between teams are rejected
- **WHEN** a cell on `spawns-team-a` is also present on `spawns-team-b`
- **THEN** it returns `{ ok: false, error: { code: "overlapping-spawn-cells" } }`

#### Scenario: Exits missing target properties are rejected
- **WHEN** an exit object lacks `targetMapId`, `entryX`, or `entryY` or has invalid types
- **THEN** it returns `{ ok: false, error: { code: "invalid-exit-properties" } }`

#### Scenario: Exits and spawns are canonically sorted
- **WHEN** `parseTiledMap(json)` successfully parses a combat map
- **THEN** `exits` are sorted by `(trigger.y, trigger.x)` ascending and spawns are sorted by `(y, x)` ascending

### Requirement: Map Content Registry (createMapRegistry)
The kernel SHALL provide `createMapRegistry(maps: readonly MapRules[]): MapRegistryResult` validating a collection of `MapRules` into an immutable `MapRegistry` or returning a typed error. The registry MUST validate `mapId` uniqueness across maps and cross-map exits in exact precedence order: `missing-target-map`, `entry-out-of-bounds`, and `entry-blocked`. The registry SHALL be pure and never throw.

#### Scenario: Valid map collection produces a MapRegistry
- **GIVEN** an array of valid `MapRules` where all exit targets exist and point to unblocked in-bounds cells
- **WHEN** `createMapRegistry(maps)` is called
- **THEN** it returns `{ ok: true, value: MapRegistry }` with `get`, `has`, and `list` methods

#### Scenario: Duplicate mapId returns duplicate-map-id error
- **GIVEN** an array of `MapRules` containing two maps with the same `mapId`
- **WHEN** `createMapRegistry(maps)` is called
- **THEN** it returns `{ ok: false, error: { code: "duplicate-map-id", mapId } }`

#### Scenario: Exit targeting nonexistent map returns missing-target-map error
- **GIVEN** a map with an exit targeting `"nonexistent-map"`
- **WHEN** `createMapRegistry(maps)` is called
- **THEN** it returns `{ ok: false, error: { code: "missing-target-map", mapId, targetMapId: "nonexistent-map" } }`

#### Scenario: Exit targeting out-of-bounds cell returns entry-out-of-bounds error
- **GIVEN** an exit targeting `targetMap` at `(99, 99)` which exceeds `targetMap` bounds
- **WHEN** `createMapRegistry(maps)` is called
- **THEN** it returns `{ ok: false, error: { code: "entry-out-of-bounds", mapId, cell: { x: 99, y: 99 } } }`

#### Scenario: Exit targeting blocked tile returns entry-blocked error
- **GIVEN** an exit targeting `targetMap` at `(2, 3)` where `targetMap.collision` is 1
- **WHEN** `createMapRegistry(maps)` is called
- **THEN** it returns `{ ok: false, error: { code: "entry-blocked", mapId, cell: { x: 2, y: 3 } } }`

#### Scenario: Exit validation precedence order is strictly observed
- **GIVEN** an exit with a nonexistent target map and another exit with a blocked cell
- **WHEN** evaluating exits in map and sorted exit order
- **THEN** the first encountered failure wins and stops further evaluation
