# Spec Delta

## MODIFIED Requirements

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

The kernel SHALL provide `startCombat({ mapRules, player, enemies })` returning a new `CombatState` or an error. Success sets round 1, active index 0, player 6 AP and 3 MP, other combatants 0 AP and 0 MP, and builds the board from `mapRules` and the placements. First failure wins: `no-enemies`, `invalid-combatant-id`, `duplicate-combatant-id`, `player-defeated`, the `createCombatBoard` errors, then `out-of-bounds`, `blocked-cell`, `occupied-cell`, placing player and enemies ascending by id. On success, `startCombat` SHALL set each combatant's `currentMp` from their `character.currentMp` value, then override the player's `currentMp` to 3. This sync establishes `Combatant.currentMp` as the authoritative per-turn MP resource for the combat session.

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

#### Scenario: Player combatant MP is synced from character sheet and overridden to 3 at combat start

- **GIVEN** a player character with `currentMp: 1` and a living enemy
- **WHEN** `startCombat` is called
- **THEN** the player combatant's `currentMp` is 3 (not 1), and the enemy combatant's `currentMp` is 0

#### Scenario: Enemy combatant MP is synced from character sheet at combat start

- **GIVEN** an enemy character with `currentMp: 2` and a living player
- **WHEN** `startCombat` is called
- **THEN** the enemy combatant's `currentMp` is 2 (the value from character sheet)

### Requirement: Turn advance (endTurn)

The kernel SHALL provide `endTurn(state)` returning a new state or a closed error. From one step after `activeIndex`, scanning at most `turnOrder.length - 1` steps with wraparound, it SHALL activate the first combatant whose `character.currentHp > 0` and refresh only it to 6 AP and 3 MP, absolutely. The round SHALL increase by 1 exactly when the scan wraps past the last index. With no other living combatant it MUST return `no-living-combatant`; a malformed state returns `invalid-combat-state`. On success, `endTurn` SHALL sync the outgoing active combatant's `currentMp` back to their `character.currentMp` before advancing, so the character sheet reflects combat MP expenditure.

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

#### Scenario: Outgoing active combatant MP is synced back to character sheet

- **GIVEN** a started combat where the player has spent 2 MP (combatant `currentMp: 1`, character sheet `currentMp: 3`)
- **WHEN** `endTurn` is called and advances to an enemy
- **THEN** the player's `character.currentMp` becomes 1 (the combatant's remaining MP), and the new active enemy has 3 MP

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

## ADDED Requirements

### Requirement: Combat movement operation (spendMpToMoveInCombat)

The kernel SHALL provide `spendMpToMoveInCombat(state, path)` returning a new `CombatState` or an error. `path` is a `Cell[]` of adjacent cells from the active combatant's current position to a target cell. The function SHALL validate that the active combatant has sufficient `currentMp` for the path length (each step costs 1 MP), that each step is to a free, in-bounds, non-blocked cell, and that the path is contiguous. On success it SHALL deduct the path length from the active combatant's `currentMp`, move the combatant along the path on the board, and return the new state. Errors, first wins: `invalid-combat-state`, `not-active-combatant-turn` (only the active combatant may move), `insufficient-mp`, `invalid-path` (non-contiguous, out-of-bounds, blocked, or occupied intermediate cells), `target-occupied` (final cell occupied). The function MUST NOT modify `character.currentMp` directly; only `Combatant.currentMp` changes. The input state MUST NOT be mutated.

#### Scenario: Active combatant moves along a valid path spending MP

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 3`, and the path `[{ x: 2, y: 1 }, { x: 3, y: 1 }]` is free
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: true }`, the player combatant is now at `{ x: 3, y: 1 }`, and their `currentMp` is 1

#### Scenario: Movement with insufficient MP is rejected

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 1`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "insufficient-mp" }`, the player position and MP are unchanged

#### Scenario: Non-contiguous path is rejected

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 3`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 3, y: 1 }])` is called (skipping cells)
- **THEN** it returns `{ ok: false, error: "invalid-path" }`, the player position and MP are unchanged

#### Scenario: Path through blocked cell is rejected

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 3`, and `collision` marks `{ x: 2, y: 1 }` as blocked
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "invalid-path" }`, the player position and MP are unchanged

#### Scenario: Path through occupied cell is rejected

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 3`, and an enemy occupies `{ x: 2, y: 1 }`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "invalid-path" }`, the player position and MP are unchanged

#### Scenario: Final cell occupied is rejected as target-occupied

- **GIVEN** a started combat where the player is active at `{ x: 1, y: 1 }` with `currentMp: 3`, and an enemy occupies `{ x: 3, y: 1 }`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "target-occupied" }`, the player position and MP are unchanged

#### Scenario: Out-of-bounds step in path is rejected

- **GIVEN** a 3×3 board, player active at `{ x: 1, y: 1 }` with `currentMp: 3`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }, { x: 3, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "invalid-path" }`, the player position and MP are unchanged

#### Scenario: Movement only allowed on active combatant's turn

- **GIVEN** a started combat where `"enemy-a"` is the active combatant with `currentMp: 3`, and the player is at `{ x: 1, y: 1 }` with `currentMp: 3`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }])` is called for the player
- **THEN** it returns `{ ok: false, error: "not-active-combatant-turn" }`, no position or MP change

#### Scenario: Invalid combat state is rejected

- **GIVEN** a state with `activeIndex: 99` and `turnOrder` of length 2
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }])` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

#### Scenario: Movement is pure and returns new combatants array

- **GIVEN** a started combat projected to active combatant position and MP
- **WHEN** `spendMpToMoveInCombat` succeeds
- **THEN** the returned `combatants` array is a different reference, and the input state's combatant position and MP are unchanged

#### Scenario: Character.currentMp is not modified by combat movement

- **GIVEN** a started combat where the player is active with `character.currentMp: 3` and combatant `currentMp: 3`
- **WHEN** `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }])` succeeds
- **THEN** the combatant's `currentMp` is 2, and `character.currentMp` is still 3