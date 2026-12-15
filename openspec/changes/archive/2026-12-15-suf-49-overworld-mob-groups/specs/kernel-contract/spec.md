# Spec Delta

## ADDED Requirements

### Requirement: Overworld state type

The kernel SHALL define readonly `OverworldState` as `{ currentMapId: string; playerPosition: Cell; mobGroups: readonly MobGroupState[] }`. `MobGroupState` is `{ groupId: string; mapId: string; anchor: MobGroupAnchor; available: boolean; respawnTimer: number }` where `respawnTimer` is 0 when available, positive when respawning. The state is deterministic and serializable.

#### Scenario: OverworldState carries current map and player position
- **GIVEN** an `OverworldState` with `currentMapId: "overworld-01"`, `playerPosition: { x: 5, y: 5 }`
- **WHEN** its fields are read
- **THEN** `currentMapId` is "overworld-01", `playerPosition` is `{ x: 5, y: 5 }`

#### Scenario: MobGroupState tracks availability and respawn timer
- **GIVEN** a `MobGroupState` with `available: false`, `respawnTimer: 3`
- **WHEN** its fields are read
- **THEN** `available` is false, `respawnTimer` is 3

#### Scenario: Available mob group has respawnTimer 0
- **GIVEN** a `MobGroupState` with `available: true`
- **WHEN** its fields are read
- **THEN** `respawnTimer` is 0

### Requirement: MobGroupView type

The kernel SHALL define readonly `MobGroupView` as `{ groupId: string; cell: Cell; available: boolean; respawnTurnsRemaining: number | null; monsterTemplateIds: readonly string[] }` for the `queryMobGroups` result.

#### Scenario: MobGroupView carries all query fields
- **GIVEN** a `MobGroupView` with all fields populated
- **WHEN** its fields are read
- **THEN** it contains `groupId`, `cell`, `available`, `respawnTurnsRemaining`, and `monsterTemplateIds`

### Requirement: Engage result type

The kernel SHALL define the success result of `engageMobGroup` as `{ combatMapId: string; spawnCandidates: readonly Cell[]; playerStartCell: Cell }` and the error type `EngageError` as `"mob-group-not-found" | "mob-group-unavailable" | "combat-map-not-found" | "no-spawn-candidates" | "player-defeated"`.

#### Scenario: Engage success result has combat map, spawns, and player start
- **GIVEN** a successful engage result
- **WHEN** its fields are read
- **THEN** it contains `combatMapId`, `spawnCandidates`, and `playerStartCell`

### Requirement: MobGroupEngaged event type

The kernel SHALL define `MobGroupEngaged` event as `{ type: "MobGroupEngaged"; mapId: string; groupId: string; combatMapId: string; playerCharacterId: string; spawnCandidates: readonly Cell[] }`.

#### Scenario: MobGroupEngaged event carries engagement data
- **GIVEN** a `MobGroupEngaged` event
- **WHEN** its fields are read
- **THEN** it contains `type`, `mapId`, `groupId`, `combatMapId`, `playerCharacterId`, and `spawnCandidates`

### Requirement: OverworldStateChanged event type

The kernel SHALL define `OverworldStateChanged` event as `{ type: "OverworldStateChanged"; mapId: string; groupId: string }`.

#### Scenario: OverworldStateChanged event carries group and map
- **GIVEN** an `OverworldStateChanged` event
- **WHEN** its fields are read
- **THEN** it contains `type`, `mapId`, and `groupId`

### Requirement: Commands and events envelope extension

The kernel SHALL extend the command and event envelopes to include `queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn` commands and `MobGroupEngaged`, `OverworldStateChanged` events. The envelope structure follows the existing pattern in `kernel-contract`.

#### Scenario: queryMobGroups command is accepted by the envelope
- **GIVEN** a command envelope with `queryMobGroups` payload
- **WHEN** the envelope is validated
- **THEN** it compiles

#### Scenario: engageMobGroup command is accepted by the envelope
- **GIVEN** a command envelope with `engageMobGroup` payload
- **WHEN** the envelope is validated
- **THEN** it compiles

#### Scenario: advanceOverworldTurn command is accepted by the envelope
- **GIVEN** a command envelope with `advanceOverworldTurn` payload
- **WHEN** the envelope is validated
- **THEN** it compiles

#### Scenario: MobGroupEngaged event is accepted by the envelope
- **GIVEN** an event envelope with `MobGroupEngaged` payload
- **WHEN** the envelope is validated
- **THEN** it compiles

#### Scenario: OverworldStateChanged event is accepted by the envelope
- **GIVEN** an event envelope with `OverworldStateChanged` payload
- **WHEN** the envelope is validated
- **THEN** it compiles
