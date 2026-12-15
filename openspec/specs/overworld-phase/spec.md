# overworld-phase Specification

## Purpose
Defines the overworld phase state machine and the deterministic transition from overworld exploration to turn-based combat when the player engages a monster group.

## Requirements

### Requirement: OverworldState type
The kernel SHALL define `OverworldState` as a readonly type with `player: Character`, `currentMapId: string`, `monsterGroups: MonsterGroup[]`, where `MonsterGroup` is `{ id: string, cell: Cell, enemies: Character[] }`. All fields are integers or readonly references; no runtime mutation.

#### Scenario: OverworldState is constructible
- **WHEN** a valid player character, map ID, and monster group array are provided
- **THEN** `OverworldState` can be constructed with all fields populated

### Requirement: EngageMonster command type
The kernel SHALL define `EngageMonster` as a readonly command type with `type: "engage-monster"`, `monsterGroupId: string`, carrying only the ID of the monster group the player interacts with.

#### Scenario: EngageMonster carries only the monster group ID
- **WHEN** an `EngageMonster` command is created
- **THEN** it contains exactly `type: "engage-monster"` and `monsterGroupId: string`

### Requirement: Engage monster produces CombatState
The kernel SHALL provide `engageMonster(state: OverworldState, command: EngageMonster)` returning `{ ok: true, value: CombatState }` or `{ ok: false, error: "monster-group-not-found" | "no-combat-map" | "invalid-combat-map" }`. The function is pure, integer-only, never throws, and selects the combat map and spawn cells deterministically from the monster group and map registry.

#### Scenario: Successful engagement creates CombatState
- **GIVEN** an `OverworldState` with a valid monster group at the player's cell
- **WHEN** `engageMonster` is called with that monster group's ID
- **THEN** returns `{ ok: true, value: CombatState }` with round 1, player 6 AP / 3 MP, enemies placed on team B spawns, player on a team A spawn

#### Scenario: Monster group not found returns error
- **GIVEN** an `OverworldState` with monster groups
- **WHEN** `engageMonster` is called with a non-existent `monsterGroupId`
- **THEN** returns `{ ok: false, error: "monster-group-not-found" }`

#### Scenario: No combat map available returns error
- **GIVEN** an `OverworldState` where the map registry has no combat map for the encounter
- **WHEN** `engageMonster` is called
- **THEN** returns `{ ok: false, error: "no-combat-map" }`

### Requirement: Combat map selection is deterministic
The kernel SHALL select the combat map by: from the map registry, pick the first combat map (`mapClass === "combat"`) whose `mapId` starts with the overworld map's `mapId` prefix (e.g., "forest" → "forest-combat-1"), or if none, the first combat map in registry order. Selection uses UTF-16 code unit comparison; no randomness.

#### Scenario: Map selected by prefix match
- **GIVEN** a registry with combat maps "forest-combat-1", "forest-combat-2", "cave-combat-1"
- **WHEN** engaging on overworld map "forest"
- **THEN** "forest-combat-1" is selected

#### Scenario: Map selected by registry order when no prefix match
- **GIVEN** a registry with combat maps "arena-1", "arena-2"
- **WHEN** engaging on overworld map "plains" (no prefix match)
- **THEN** "arena-1" is selected

### Requirement: Spawn cell selection is deterministic
The kernel SHALL place the player on the first `teamASpawns` cell (by `y, x` order) that is not blocked by collision. Enemies are placed on `teamBSpawns` cells in ascending enemy `id` order, each taking the first free `teamBSpawns` cell. If insufficient spawns, placement fails with the `startCombat` error propagated.

#### Scenario: Player placed on first free team A spawn
- **GIVEN** a combat map with `teamASpawns = [{0,1}, {0,2}]` and collision blocks {0,1}
- **WHEN** `engageMonster` runs
- **THEN** player is placed at {0,2}

#### Scenario: Enemies placed on team B spawns in id order
- **GIVEN** two enemies with ids "goblin-1", "goblin-2" and `teamBSpawns = [{5,5}, {5,6}]`
- **WHEN** `engageMonster` runs
- **THEN** "goblin-1" at {5,5}, "goblin-2" at {5,6}
