# Spec Delta

## MODIFIED Requirements

### Requirement: Combat initialization (startCombat)

The kernel SHALL provide `startCombat({ mapRules, player, enemies })` returning a new `CombatState` or an error. Success sets round 1, active index 0, player 6 AP and 3 MP, other combatants 0 AP and 0 MP, and builds the board from `mapRules` and the placements. First failure wins: `no-enemies`, `invalid-combatant-id`, `duplicate-combatant-id`, `player-defeated`, the `createCombatBoard` errors, then `out-of-bounds`, `blocked-cell`, `occupied-cell`, placing player and enemies ascending by id.

#### Scenario: A valid input starts combat on the player's turn

- **GIVEN** valid combat `MapRules` for a 3×3 map, a living player placement and one living enemy placement on distinct free cells
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: true }` with `round` 1, `activeIndex` 0, the player combatant at `currentAp` 6 and `currentMp` 3, the enemy combatant at `currentAp` 0 and `currentMp` 0, and both placements on the board

#### Scenario: An empty enemy list is rejected

- **GIVEN** a living player placement and an empty `enemies` array
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "no-enemies" }` with no throw

#### Scenario: A duplicate combatant id is rejected

- **GIVEN** a player and an enemy whose characters share the same id
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "duplicate-combatant-id" }` with no throw

#### Scenario: An empty combatant id is rejected

- **GIVEN** a placement whose character id is `""`
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "invalid-combatant-id" }` with no throw

#### Scenario: A defeated player is rejected

- **GIVEN** a player placement whose character has `currentHp: 0` and a living enemy
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "player-defeated" }` with no throw

#### Scenario: Invalid map rules are rejected with the board error code

- **GIVEN** `MapRules` with `mapClass: "overworld"` and otherwise valid placements
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "invalid-map-class" }`, reusing the `createCombatBoard` code unchanged

#### Scenario: An out-of-bounds placement is rejected

- **GIVEN** a 3×3 combat map and an enemy placement on `{ x: 3, y: 1 }`
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "out-of-bounds" }` with no throw

#### Scenario: A blocked placement is rejected

- **GIVEN** a combat map whose `collision` marks the enemy cell as blocked
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "blocked-cell" }` with no throw

#### Scenario: Overlapping placements are rejected

- **GIVEN** two living enemies placed on the same free cell with distinct ids
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "occupied-cell" }` for the enemy that comes second in ascending id order

#### Scenario: Duplicate ids win over a placement error

- **GIVEN** a duplicate enemy id and an enemy placement on a blocked cell
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "duplicate-combatant-id" }`, proving the id checks run before placement

#### Scenario: An empty id wins over invalid map rules

- **GIVEN** an empty enemy character id and `MapRules` with `mapClass: "overworld"`
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "invalid-combatant-id" }`, proving id checks run before board creation

#### Scenario: An empty enemy list wins over invalid map rules

- **GIVEN** an empty `enemies` array and `MapRules` with `mapClass: "overworld"`
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "no-enemies" }`, proving the emptiest input is reported first

#### Scenario: A defeated player wins over invalid map rules

- **GIVEN** a player with `currentHp: 0` and `MapRules` with `mapClass: "overworld"`
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "player-defeated" }`, proving the combatant checks run before board creation

#### Scenario: Invalid map rules win over a placement error

- **GIVEN** `MapRules` with `mapClass: "overworld"` and an enemy placement on `{ x: 9, y: 9 }` of a 3×3 map
- **WHEN** `startCombat` is called
- **THEN** it returns `{ ok: false, error: "invalid-map-class" }`, proving board creation runs before placement

## ADDED Requirements

### Requirement: Spell casting (castSpell)

The kernel SHALL provide `castSpell(state, spellId)` returning a new `CombatState` or an error. Success consumes `apCost` from the active combatant, and performs spell logic (for now just validating known spells and AP). Failures: `"spell-not-known"`, `"insufficient-ap"`, `"invalid-combat-state"`.

#### Scenario: Casting a known spell with enough AP succeeds

- **GIVEN** a player with `spell-strike` known and enough AP
- **WHEN** `castSpell` is called with `spell-strike`
- **THEN** the player AP is reduced by the cost and the state remains valid

#### Scenario: Casting a spell the active combatant does not know fails

- **GIVEN** a combat state where the active combatant does not list the spell among their known spells
- **WHEN** `castSpell` is called with that spell id
- **THEN** it returns `{ ok: false, error: "spell-not-known" }` and the state is unchanged

#### Scenario: Casting a spell with insufficient AP fails

- **GIVEN** a combat state where the active combatant knows the spell but their `currentAp` is below the spell's `apCost`
- **WHEN** `castSpell` is called with that spell id
- **THEN** it returns `{ ok: false, error: "insufficient-ap" }` and the state is unchanged

#### Scenario: Casting on an invalid combat state fails

- **GIVEN** a combat state with an invalid `activeIndex`
- **WHEN** `castSpell` is called with any spell id
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` and no throw
