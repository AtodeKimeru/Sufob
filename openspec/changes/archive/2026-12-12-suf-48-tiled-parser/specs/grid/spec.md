# Spec Delta

## ADDED Requirements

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
