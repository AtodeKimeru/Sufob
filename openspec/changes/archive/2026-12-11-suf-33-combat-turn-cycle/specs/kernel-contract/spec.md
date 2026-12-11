# Spec Delta

## ADDED Requirements

### Requirement: Combat state and combatant shape

The kernel SHALL define readonly `Combatant` as `{ id, character, currentAp, currentMp }` and readonly `CombatState` as `{ playerId, combatants, turnOrder, activeIndex, round, board }`. A placement is `{ character, cell }`. `Combatant.id` MUST equal `character.id`. `currentAp` and `currentMp` are the only per-turn AP/MP authority: turn functions MUST leave `character.currentMp` unchanged. `board` is a runtime `CombatBoard` handle, not a save format. AP, MP, round and indexes are integers.

#### Scenario: Combatant id mirrors the character id

- **GIVEN** a player character with id `"player-1"` and an enemy character with id `"enemy-1"`
- **WHEN** `startCombat` succeeds with those placements
- **THEN** the state contains a combatant with id `"player-1"` and a combatant with id `"enemy-1"`, and no other combatant ids

#### Scenario: Turn functions leave Character.currentMp untouched

- **GIVEN** a player character with `currentMp: 1` and an enemy character with `currentMp: 1`
- **WHEN** `startCombat` and then `endTurn` are called
- **THEN** the active combatant's `currentMp` is 3 and every embedded `character.currentMp` is still 1

#### Scenario: Combat state carries the opaque board as a runtime handle

- **GIVEN** a successful `startCombat` result
- **WHEN** `combatantsOnBoard(state.board)` is called, and `placeCombatant` is called on a structured clone of `state.board`
- **THEN** the query lists the player and every enemy placement, and the clone is rejected as `unknown-board`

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

### Requirement: Deterministic turn order

The kernel SHALL build `turnOrder` as the player id followed by every enemy id ascending, compared by UTF-16 code unit (`<`/`>`), never `localeCompare`. `combatants` MUST use the same order. The order MUST contain every combatant, defeated or not, and MUST be identical for any permutation of the `enemies` input. Defeat is evaluated only when a turn is advanced.

#### Scenario: Enemies are ordered independently of input order

- **GIVEN** enemies supplied in the order `["enemy-b", "enemy-a", "enemy-c"]`
- **WHEN** `startCombat` is called
- **THEN** `turnOrder` is `["player", "enemy-a", "enemy-b", "enemy-c"]`

#### Scenario: Code-unit order differs from locale order

- **GIVEN** enemies with ids `"Zulu"` and `"alpha"`
- **WHEN** `startCombat` is called
- **THEN** `turnOrder` is `["player", "Zulu", "alpha"]`, because `Z` (90) sorts before `a` (97)

#### Scenario: Numeric suffixes are compared lexicographically

- **GIVEN** enemies with ids `"enemy-10"` and `"enemy-2"`
- **WHEN** `startCombat` is called
- **THEN** `turnOrder` is `["player", "enemy-10", "enemy-2"]`, not numeric order

#### Scenario: Defeated combatants remain in the turn order

- **GIVEN** an enemy whose character has `currentHp: 0`
- **WHEN** `startCombat` is called
- **THEN** that enemy id is present in `turnOrder` and in `combatants`

### Requirement: Turn advance (endTurn)

The kernel SHALL provide `endTurn(state)` returning a new state or a closed error. From one step after `activeIndex`, scanning at most `turnOrder.length - 1` steps with wraparound, it SHALL activate the first combatant whose `character.currentHp > 0` and refresh only it to 6 AP and 3 MP, absolutely. The round SHALL increase by 1 exactly when the scan wraps past the last index. With no other living combatant it MUST return `no-living-combatant`; a malformed state returns `invalid-combat-state`.

#### Scenario: Ending a turn passes control to the next living combatant

- **GIVEN** a started combat with the player active and living enemies `"enemy-a"` and `"enemy-b"`
- **WHEN** `endTurn` is called
- **THEN** `activeIndex` points at `"enemy-a"`, `"enemy-a"` has 6 AP and 3 MP, `"enemy-b"` still has 0 AP and 0 MP, and the round is unchanged

#### Scenario: Defeated combatants are skipped

- **GIVEN** the player is active and `"enemy-a"` has `currentHp: 0` while `"enemy-b"` is living
- **WHEN** `endTurn` is called
- **THEN** `"enemy-b"` becomes active and is refreshed to 6 AP and 3 MP

#### Scenario: Wrapping to the player increments the round

- **GIVEN** the last combatant in `turnOrder` is active and living, with the player living
- **WHEN** `endTurn` is called
- **THEN** the player becomes active with 6 AP and 3 MP and the round increases by exactly 1

#### Scenario: The round does not change inside a round

- **GIVEN** the player is active with at least two living enemies
- **WHEN** `endTurn` is called before the order reaches the last enemy
- **THEN** the round is unchanged

#### Scenario: Unspent points do not carry over

- **GIVEN** the player is active with `currentAp: 2` and `currentMp: 1`, and two living enemies
- **WHEN** `endTurn` is called three times so control returns to the player
- **THEN** the player is refreshed to exactly 6 AP and 3 MP, not 8 AP and 4 MP

#### Scenario: No other living combatant is a closed error

- **GIVEN** a started combat whose only enemy has `currentHp: 0` and the player is active
- **WHEN** `endTurn` is called
- **THEN** it returns `{ ok: false, error: "no-living-combatant" }` with no `value` and no throw

#### Scenario: A malformed state is rejected

- **GIVEN** a state whose `activeIndex` is 9 while `turnOrder` holds three ids
- **WHEN** `endTurn` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

#### Scenario: The input state is not mutated

- **GIVEN** a started combat with a recorded projection of its `activeIndex`, `round` and combatant AP/MP
- **WHEN** `endTurn` returns successfully
- **THEN** the input state's `activeIndex`, `round` and combatant AP/MP values are unchanged

### Requirement: Active combatant (getActiveCombatant)

The kernel SHALL provide `getActiveCombatant(state)` returning `{ ok: true, value: Combatant }` for the combatant named by `turnOrder[activeIndex]`, or `{ ok: false, error: "invalid-combat-state" }` when `activeIndex` is not an integer in `[0, turnOrder.length - 1]` or that id has no combatant. It never throws and does not evaluate defeat.

#### Scenario: The player is active at combat start

- **GIVEN** a successful `startCombat` result
- **WHEN** `getActiveCombatant` is called
- **THEN** it returns `{ ok: true }` with the player combatant

#### Scenario: The selector follows the advance

- **GIVEN** a started combat with living enemies `"enemy-a"` and `"enemy-b"` and one `endTurn` call
- **WHEN** `getActiveCombatant` is called
- **THEN** it returns `{ ok: true }` with the `"enemy-a"` combatant

#### Scenario: An out-of-range active index is rejected

- **GIVEN** a state whose `activeIndex` is 9
- **WHEN** `getActiveCombatant` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

#### Scenario: A turn-order id with no combatant is rejected

- **GIVEN** a state whose `turnOrder[activeIndex]` is `"ghost"` and no combatant has that id
- **WHEN** `getActiveCombatant` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

### Requirement: Turn-cycle determinism and immutability

Every turn-cycle function SHALL be pure: the same input MUST produce the same result, no input MAY be mutated, and every successful transition MUST return a new state with a new `combatants` array. AP, MP, round and indexes MUST be integers. Implementations MUST NOT use `Math.random`, `Date.now`, `new Date`, timers, `localeCompare`, or iteration over object or `Set` insertion order.

#### Scenario: Repeated calls produce identical results

- **GIVEN** two calls to `startCombat` with deeply equal inputs
- **WHEN** both results are projected to `activeId`, `round`, `turnOrder`, combatant AP/MP and board occupants
- **THEN** the two projections are deeply equal

#### Scenario: Repeated `endTurn` calls produce identical results

- **GIVEN** two calls to `endTurn` with the same state
- **WHEN** both results are projected the same way
- **THEN** the two projections are deeply equal

#### Scenario: Every resource value is an integer

- **GIVEN** any state produced by `startCombat` or `endTurn`
- **WHEN** `currentAp`, `currentMp`, `round` and `activeIndex` are inspected
- **THEN** each value satisfies `Number.isInteger`
