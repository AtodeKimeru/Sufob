# Spec Delta

## MODIFIED Requirements

### Requirement: Tiled JSON Map Rules Parsing (parseTiledMap)

The kernel SHALL provide `parseTiledMap(raw: unknown): ParseTiledMapResult` converting a parsed Tiled JSON map structure into `MapRules` or returning a typed error. The parser MUST validate dimensions (width and height in `[1, 256]`), custom properties (`mapId` slug, `mapClass`), tile layers (`ground`, `collision`, `los`), and object layers (`exits`, and on combat maps `spawns-team-a` and `spawns-team-b`, and on overworld maps optionally `mob-groups`). The parser SHALL be pure, never perform I/O, and never throw.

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

#### Scenario: Valid overworld map without mob-groups parses successfully
- **GIVEN** a valid Tiled JSON structure for an overworld map with ground, collision, los, and exits layers, but no mob-groups layer
- **WHEN** `parseTiledMap(json)` is called
- **THEN** it returns `{ ok: true, value: MapRules }` with `mapClass: "overworld"`, empty `teamASpawns` and `teamBSpawns`, and empty `mobGroupAnchors` array

#### Scenario: Valid overworld map with mob-groups layer parses successfully
- **GIVEN** a valid Tiled JSON structure for an overworld map with ground, collision, los, exits, and a mob-groups object layer containing point objects
- **WHEN** `parseTiledMap(json)` is called
- **THEN** it returns `{ ok: true, value: MapRules }` with `mapClass: "overworld"` and `mobGroupAnchors` containing the parsed anchors sorted by `(y, x)`

#### Scenario: Mob-group object layer with non-point objects is rejected
- **WHEN** a mob-groups object layer contains an object with `point: false` or non-zero width/height
- **THEN** it returns `{ ok: false, error: { code: "non-point-object" } }`

#### Scenario: Mob-group anchor with missing required properties is rejected
- **WHEN** a mob-group anchor point lacks `groupId`, `monsterTemplateIds`, or `respawnTurns` properties, or has invalid types
- **THEN** it returns `{ ok: false, error: { code: "invalid-mob-group-properties" } }`

#### Scenario: Duplicate mob-group anchor cells are rejected
- **WHEN** two mob-group anchors on the same layer resolve to the exact same cell `(x, y)`
- **THEN** it returns `{ ok: false, error: { code: "duplicate-cell-in-layer" } }`

#### Scenario: Mob-group anchors are sorted by (y, x)
- **WHEN** `parseTiledMap(json)` successfully parses an overworld map with multiple mob-group anchors
- **THEN** `mobGroupAnchors` is sorted by `(anchor.cell.y, anchor.cell.x)` ascending

## ADDED Requirements

### Requirement: MapRules rule type extension for mob groups

The kernel SHALL extend the `MapRules` type to include `mobGroupAnchors: readonly MobGroupAnchor[]`. `mobGroupAnchors` is empty for combat maps. This requirement is type-level only.

#### Scenario: MapRules carries overworld mapClass and mobGroupAnchors
- **GIVEN** a `MapRules` literal with `mapClass: "overworld"`, `width: 10`, `height: 10`, and `mobGroupAnchors: [{ cell: { x: 1, y: 2 }, groupId: "goblin-camp", monsterTemplateIds: ["goblin"], respawnTurns: 5, direction: "S" }]`
- **WHEN** its fields are read
- **THEN** `mapClass` is "overworld", `mobGroupAnchors` contains the anchor

#### Scenario: MapRules mobGroupAnchors is empty for combat maps
- **GIVEN** a `MapRules` literal with `mapClass: "combat"`, `width: 10`, `height: 10`
- **WHEN** its fields are read
- **THEN** `mobGroupAnchors` is an empty array
