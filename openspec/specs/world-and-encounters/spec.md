# World and Encounters Specification

## Purpose

Defines the overworld map contract, mob-group object layer schema and parsing, static monster group positions, spawn candidate selection rules, respawn behavior, and the commands and events for querying mob groups and engaging them to start combat.

## Requirements

### Requirement: Overworld map class contract

The kernel SHALL accept `mapClass: "overworld"` in `parseTiledMap` and produce `MapRules` with empty `teamASpawns` and `teamBSpawns` arrays, while still requiring `ground`, `collision`, `los`, and `exits` layers. The `mob-groups` object layer is optional on overworld maps; when present, its points are parsed into `MobGroupAnchor` entries in the returned `MapRules`.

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

### Requirement: MobGroupAnchor schema

The kernel SHALL define `MobGroupAnchor` as a type with `cell: Cell`, `groupId: string`, `monsterTemplateIds: readonly string[]`, `respawnTurns: number`, and `direction: "N" | "E" | "S" | "W"`. The `groupId` MUST match `^[a-z0-9]+(-[a-z0-9]+)*$`. `monsterTemplateIds` MUST be a non-empty array of strings matching the same pattern. `respawnTurns` MUST be a positive integer. `direction` defaults to `"S"` when not specified on the anchor.

#### Scenario: MobGroupAnchor type validates required fields
- **GIVEN** a `MobGroupAnchor` with all required fields
- **WHEN** it is type-checked
- **THEN** it compiles

#### Scenario: MobGroupAnchor rejects invalid groupId
- **GIVEN** a `MobGroupAnchor` with `groupId: "Invalid_Group"`
- **WHEN** it is type-checked
- **THEN** it fails to compile (or validation rejects at parse time)

#### Scenario: MobGroupAnchor rejects empty monsterTemplateIds
- **GIVEN** a `MobGroupAnchor` with `monsterTemplateIds: []`
- **WHEN** `parseTiledMap` validates it
- **THEN** it returns `{ ok: false, error: { code: "invalid-mob-group-properties" } }`

#### Scenario: MobGroupAnchor rejects non-positive respawnTurns
- **GIVEN** a `MobGroupAnchor` with `respawnTurns: 0`
- **WHEN** `parseTiledMap` validates it
- **THEN** it returns `{ ok: false, error: { code: "invalid-mob-group-properties" } }`

#### Scenario: MobGroupAnchor defaults direction to South
- **GIVEN** a mob-group anchor object without a `direction` property
- **WHEN** `parseTiledMap` parses it
- **THEN** the resulting `MobGroupAnchor` has `direction: "S"`

#### Scenario: MobGroupAnchor accepts valid direction
- **GIVEN** a mob-group anchor object with `direction: "E"`
- **WHEN** `parseTiledMap` parses it
- **THEN** the resulting `MobGroupAnchor` has `direction: "E"`

### Requirement: Mob group spawn candidate selection - lookup and filtering

The kernel SHALL provide `selectSpawnCandidates(mapRules, anchor, partyLevel, registry)` returning `readonly Cell[]` of candidate cells for placing a mob group's combatants. Candidates are the anchor's `teamASpawns` from the target combat map (looked up via `MapRegistry` using `anchor.groupId` as `mapId`), filtered to free cells (no collision, in bounds), sorted by `(y, x)` ascending. The number of candidates returned equals the length of `anchor.monsterTemplateIds`, clamped to available free cells. If the target combat map is not found or has no spawns, the result is an empty array.

#### Scenario: Selects spawn candidates from target combat map
- **GIVEN** an overworld map with a mob-group anchor pointing to combat map "arena-01", which has 3 teamASpawns at (1,1), (2,1), (1,2), and partyLevel 1
- **WHEN** `selectSpawnCandidates(mapRules, anchor, 1)` is called with a registry containing "arena-01"
- **THEN** it returns the first 3 free spawn cells sorted by (y, x), matching `monsterTemplateIds` length

#### Scenario: Clamps to available free cells when fewer than monster count
- **GIVEN** an anchor with 3 monsterTemplateIds but target combat map has only 2 free teamASpawns
- **WHEN** `selectSpawnCandidates` is called
- **THEN** it returns only the 2 free cells

#### Scenario: Returns empty when target combat map not found
- **GIVEN** an anchor with `groupId: "nonexistent-map"` and a registry without that map
- **WHEN** `selectSpawnCandidates` is called
- **THEN** it returns `[]`

#### Scenario: Returns empty when target map has no teamASpawns
- **GIVEN** an anchor pointing to a combat map with empty `teamASpawns`
- **WHEN** `selectSpawnCandidates` is called
- **THEN** it returns `[]`

#### Scenario: Filters out collision-blocked spawn cells
- **GIVEN** a combat map where one teamASpawn cell has `collision === 1`
- **WHEN** `selectSpawnCandidates` is called
- **THEN** that cell is excluded from candidates

### Requirement: Mob group respawn behavior

The kernel SHALL track each mob group's respawn state in `OverworldState`. When a mob group is engaged and defeated, it becomes unavailable and a respawn timer starts at `anchor.respawnTurns`. Each overworld turn (or player action that advances time) decrements all active timers. When a timer reaches 0, the mob group becomes available again. A mob group that has not been engaged is always available. The state is deterministic and uses integer arithmetic only.

#### Scenario: Unengaged mob group is available
- **GIVEN** an `OverworldState` with a mob group that has never been engaged
- **WHEN** `isMobGroupAvailable(state, groupId)` is called
- **THEN** it returns `true`

#### Scenario: Engaged mob group becomes unavailable immediately
- **GIVEN** an `OverworldState` where a mob group was just engaged
- **WHEN** `isMobGroupAvailable(state, groupId)` is called
- **THEN** it returns `false`

#### Scenario: Respawn timer starts at anchor.respawnTurns after defeat
- **GIVEN** a mob group with `respawnTurns: 5` that was engaged and defeated
- **WHEN** the engagement ends in defeat
- **THEN** the mob group's respawn timer is set to 5

#### Scenario: Timer decrements each overworld turn
- **GIVEN** a defeated mob group with timer at 3
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the timer becomes 2

#### Scenario: Mob group becomes available when timer reaches 0
- **GIVEN** a defeated mob group with timer at 1
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** `isMobGroupAvailable(state, groupId)` returns `true`

#### Scenario: Multiple mob groups track independent timers
- **GIVEN** two defeated mob groups with timers 2 and 4
- **WHEN** `advanceOverworldTurn(state)` is called twice
- **THEN** the first becomes available, the second has timer 2

### Requirement: Query mob groups command

The kernel SHALL provide `queryMobGroups(overworldState, mapId)` returning `readonly MobGroupView[]` where each view contains `groupId`, `cell`, `available: boolean`, `respawnTurnsRemaining: number | null`, and `monsterTemplateIds`. Only anchors on the specified `mapId` are returned, sorted by `(cell.y, cell.x)`. Available groups show `respawnTurnsRemaining: null`; unavailable show the remaining integer turns.

#### Scenario: Returns all mob groups on a map with availability
- **GIVEN** an overworld state with two mob groups on "overworld-01", one available and one respawning with 3 turns
- **WHEN** `queryMobGroups(state, "overworld-01")` is called
- **THEN** it returns both groups sorted by (y, x), with correct availability and timer fields

#### Scenario: Returns empty array for map with no mob groups
- **GIVEN** an overworld state with no mob groups on "overworld-02"
- **WHEN** `queryMobGroups(state, "overworld-02")` is called
- **THEN** it returns `[]`

#### Scenario: Available groups show null respawnTurnsRemaining
- **GIVEN** an available mob group
- **WHEN** `queryMobGroups` includes it
- **THEN** its view has `respawnTurnsRemaining: null`

#### Scenario: Unavailable groups show positive integer respawnTurnsRemaining
- **GIVEN** a respawning mob group with 2 turns left
- **WHEN** `queryMobGroups` includes it
- **THEN** its view has `respawnTurnsRemaining: 2`

### Requirement: Engage mob group command - success and errors

The kernel SHALL provide `engageMobGroup(overworldState, mapId, groupId, playerCharacter)` returning either `{ ok: true, value: { combatMapId, spawnCandidates, playerStartCell } }` or `{ ok: false, error: EngageError }`. Errors: `"mob-group-not-found"`, `"mob-group-unavailable"`, `"combat-map-not-found"`, `"no-spawn-candidates"`, `"player-defeated"`. On success, the mob group is marked unavailable in the returned state, and the combat map ID, spawn candidates (from `selectSpawnCandidates`), and player start cell (first `teamASpawn` from combat map) are returned.

#### Scenario: Successful engagement returns combat setup data
- **GIVEN** an available mob group on "overworld-01" pointing to "arena-01" with valid spawns, and a living player character
- **WHEN** `engageMobGroup(state, "overworld-01", "goblin-camp", player)` is called
- **THEN** it returns `{ ok: true, value: { combatMapId: "arena-01", spawnCandidates: [...], playerStartCell: {...} } }` and the group is unavailable in the returned state

#### Scenario: Engaging unavailable group returns mob-group-unavailable
- **GIVEN** a mob group that was engaged and is respawning (timer > 0)
- **WHEN** `engageMobGroup` is called for that group
- **THEN** it returns `{ ok: false, error: "mob-group-unavailable" }`

#### Scenario: Non-existent group returns mob-group-not-found
- **GIVEN** a map with no mob group matching the given groupId
- **WHEN** `engageMobGroup` is called
- **THEN** it returns `{ ok: false, error: "mob-group-not-found" }`

#### Scenario: Missing combat map returns combat-map-not-found
- **GIVEN** an available mob group whose `groupId` does not exist in the map registry
- **WHEN** `engageMobGroup` is called
- **THEN** it returns `{ ok: false, error: "combat-map-not-found" }`

#### Scenario: Combat map with no spawns returns no-spawn-candidates
- **GIVEN** an available mob group whose target combat map has empty `teamASpawns`
- **WHEN** `engageMobGroup` is called
- **THEN** it returns `{ ok: false, error: "no-spawn-candidates" }`

#### Scenario: Defeated player returns player-defeated
- **GIVEN** a player character with `currentHp: 0`
- **WHEN** `engageMobGroup` is called
- **THEN** it returns `{ ok: false, error: "player-defeated" }`

### Requirement: Engage mob group command - error precedence

The kernel SHALL validate `engageMobGroup` inputs in fixed order: `"mob-group-not-found"`, `"mob-group-unavailable"`, `"combat-map-not-found"`, `"no-spawn-candidates"`, `"player-defeated"`. The first matching error is returned.

#### Scenario: Error order: not-found before unavailable before combat-map before spawns before player
- **GIVEN** a non-existent groupId on a map where another group is respawning
- **WHEN** `engageMobGroup` is called with the non-existent groupId
- **THEN** it returns `"mob-group-not-found"` (not `"mob-group-unavailable"`)

### Requirement: Overworld state advancement

The kernel SHALL provide `advanceOverworldTurn(state)` returning a new `OverworldState` with all active respawn timers decremented by 1 (minimum 0), and any mob group whose timer reaches 0 becomes available. The function is pure and never mutates the input state.

#### Scenario: Advances all active timers by one
- **GIVEN** a state with two respawning groups at timers 3 and 5
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the returned state has timers 2 and 4

#### Scenario: Timer at 1 becomes available after advance
- **GIVEN** a state with a group at timer 1
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the returned state has that group available (timer 0 or removed)

#### Scenario: Available groups are unaffected
- **GIVEN** a state with one available group and one respawning at timer 2
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the available group stays available, the respawning becomes timer 1

#### Scenario: Input state is not mutated
- **GIVEN** a state with a respawning group at timer 2
- **WHEN** `advanceOverworldTurn(state)` is called and the result is inspected
- **THEN** the input state still has timer 2

### Requirement: MobGroupEngaged event

The kernel SHALL emit a `MobGroupEngaged` event when `engageMobGroup` succeeds, carrying `mapId`, `groupId`, `combatMapId`, `playerCharacterId`, and `spawnCandidates`. The event is part of the kernel's event envelope and allows the view to trigger the combat transition.

#### Scenario: Event emitted on successful engagement
- **GIVEN** a successful `engageMobGroup` call
- **WHEN** the result is inspected
- **THEN** the returned events array contains a `MobGroupEngaged` event with the correct fields

#### Scenario: Event not emitted on failed engagement
- **GIVEN** a failed `engageMobGroup` call (e.g., group unavailable)
- **WHEN** the result is inspected
- **THEN** the returned events array does not contain `MobGroupEngaged`

### Requirement: OverworldStateChanged event

The kernel SHALL emit an `OverworldStateChanged` event when `advanceOverworldTurn` causes any mob group to become available (timer reaches 0), carrying the `groupId` and `mapId` of each newly available group. If no group becomes available, no event is emitted.

#### Scenario: Event emitted when group becomes available
- **GIVEN** a state with a group at timer 1
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the returned events array contains an `OverworldStateChanged` event with that group's `groupId` and `mapId`

#### Scenario: No event when no group becomes available
- **GIVEN** a state with all groups at timer > 1 or available
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the returned events array is empty

#### Scenario: Multiple groups becoming available in same turn emit one event each
- **GIVEN** a state with two groups at timer 1
- **WHEN** `advanceOverworldTurn(state)` is called
- **THEN** the returned events array contains two `OverworldStateChanged` events