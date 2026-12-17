# kernel-contract Specification

## Purpose

The kernel-contract capability defines the deterministic, integer-only primitives and boundary rules that every SUFOB simulation rule builds on, so combat and overworld math stays headless-testable and reproducible.

## Requirements

### Requirement: Integer floor division

The kernel SHALL divide a safe-integer dividend by a non-zero safe-integer divisor and return the exact mathematical quotient rounded toward negative infinity, in one rounding step at the end. A safe integer has absolute value at most 2^53 - 1. A zero quotient MUST be 0, never negative zero. A zero divisor, or any operand that is not a safe integer, MUST be rejected and produce no quotient. Operands may be any number, including non-integers; every quotient produced is a safe integer.

#### Scenario: Exact positive division needs no rounding

- **GIVEN** a dividend of 6 and a divisor of 3
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 2

#### Scenario: Positive inexact quotient rounds down, not to nearest

- **GIVEN** a dividend of 7 and a divisor of 2 (exact quotient 3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 3, not 4

#### Scenario: Negative dividend rounds toward negative infinity, not toward zero

- **GIVEN** a dividend of -7 and a divisor of 2 (exact quotient -3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4, not -3

#### Scenario: Negative divisor rounds toward negative infinity, not toward zero

- **GIVEN** a dividend of 7 and a divisor of -2 (exact quotient -3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4, not -3

#### Scenario: Both operands negative give a positive quotient rounded down

- **GIVEN** a dividend of -7 and a divisor of -2 (exact quotient 3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 3, not 4

#### Scenario: Exact negative division is not shifted down by one

- **GIVEN** a dividend of -6 and a divisor of 3
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -2, not -3

#### Scenario: Small negative quotient floors to minus one

- **GIVEN** a dividend of -1 and a divisor of 5 (exact quotient -0.2)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -1, not 0 and not negative zero

#### Scenario: Zero dividend with a negative divisor gives plain zero

- **GIVEN** a dividend of 0 and a divisor of -5
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 0, not negative zero

#### Scenario: Largest safe positive dividend keeps full precision

- **GIVEN** a dividend of 9007199254740991 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 4503599627370495, with no truncation to 32 bits

#### Scenario: Largest safe negative dividend keeps full precision and floors

- **GIVEN** a dividend of -9007199254740991 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4503599627370496

#### Scenario: Zero divisor is rejected

- **GIVEN** a dividend of 7 and a divisor of 0
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field

#### Scenario: Non-integer operand is rejected

- **GIVEN** a dividend of 7.5 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field

#### Scenario: Operand outside the safe-integer range is rejected

- **GIVEN** a dividend of 9007199254740992 and a divisor of 1
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field

### Requirement: MapRules rule type

The kernel SHALL define the `MapRules` type with `mapId`, `mapClass: "combat" | "overworld"`, `width`, `height`, `collision` (`Uint8Array`, 1 = blocks movement), `blocksLoS` (`Uint8Array`, 1 = blocks sight), `exits`, `teamASpawns`, `teamBSpawns`, exactly as in ADR-002 §2.4. `exits` is `Exit[]` with `Exit = { trigger: Cell; targetMapId: string; entry: Cell }`; spawn arrays are `Cell[]`. This requirement is type-level only: no kernel function in this change builds, sorts or validates `MapRules`. Spawn `(y, x)` ordering is enforced by the Tiled parser (ADR-002 F4), not here. The board consumes only `mapClass`, `width`, `height` and `collision`.

#### Scenario: MapRules carries combat mapClass and dimensions
- **GIVEN** a `MapRules` literal with `mapClass: "combat"`, `width: 10`, `height: 10`
- **WHEN** its fields are read
- **THEN** `mapClass` is "combat", `width` is 10, `height` is 10

#### Scenario: MapRules exits and spawns are typed with Cell
- **GIVEN** a `MapRules` literal with `exits: [{ trigger: { x: 0, y: 0 }, targetMapId: "map-2", entry: { x: 1, y: 1 } }]` and `teamASpawns: [{ x: 2, y: 0 }]`
- **WHEN** the literal is type-checked against `MapRules`
- **THEN** it compiles, and a literal with an `exits` entry missing `entry` fails to compile

### Requirement: Board creation (createCombatBoard)

The kernel SHALL provide `createCombatBoard(mapRules)` returning `CombatBoardResult`, either `{ ok: true, value: CombatBoard }` exposing `bounds` and `mapId`, or `{ ok: false, error: BoardCreationError }`. Checks run in order, first failure wins: `mapClass !== "combat"` → `"invalid-map-class"`; width or height not a safe integer in 1..256 → `"invalid-dimensions"`; `collision.length !== width * height` → `"collision-length-mismatch"`. It never mutates input and never throws.

#### Scenario: Combat board is created from valid MapRules
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 3`, `height: 3`, `collision` of length 9 all zeros
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: true, value }` whose `value.bounds` is `{ width: 3, height: 3 }` and `value.mapId` equals the input `mapId`

#### Scenario: Non-combat mapClass is rejected
- **GIVEN** MapRules with `mapClass: "overworld"`, `width: 3`, `height: 3`, `collision` of length 9
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-map-class" }` with no throw

#### Scenario: Zero width is rejected
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 0`, `height: 3`, `collision` of length 0
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }` with no throw

#### Scenario: Non-integer width is rejected
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 3.5`, `height: 3`, `collision` of length 9
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }` with no throw

#### Scenario: Non-integer height is rejected
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 2`, `height: 2.5`, `collision` of length 5
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }` with no throw

#### Scenario: Width above 256 is rejected
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 257`, `height: 3`, `collision` of length 771
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }` with no throw

#### Scenario: Collision length mismatch is rejected
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 3`, `height: 3`, `collision.length: 8`
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "collision-length-mismatch" }` with no throw

#### Scenario: Map class is checked before dimensions
- **GIVEN** MapRules with `mapClass: "overworld"`, `width: 0`, `height: 3`, `collision` of length 5
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-map-class" }`

#### Scenario: Dimensions are checked before collision length
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 3.5`, `height: 2`, `collision` of length 7 (equal to `3.5 * 2`)
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }`

#### Scenario: Invalid dimensions win over a collision length mismatch
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 257`, `height: 1`, `collision` of length 0
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** it returns `{ ok: false, error: "invalid-dimensions" }`

#### Scenario: Input MapRules is not mutated
- **GIVEN** MapRules with `mapClass: "combat"`, `width: 3`, `height: 3`
- **WHEN** `createCombatBoard(mapRules)` is called
- **THEN** the input `mapRules` fields are unchanged

### Requirement: Validated placement (placeCombatant)

The kernel SHALL provide `placeCombatant(board, combatantId, cell)` returning `PlacementResult`: a new board, or `{ ok: false, error: PlacementError }`. Checks run in order, first failure wins: `"unknown-board"`, `"invalid-combatant-id"` (empty id), `"out-of-bounds"`, `"blocked-cell"`, `"occupied-cell"`, `"duplicate-combatant-id"`. It never overwrites, never mutates the input board and never throws. Copied or deserialized boards are unknown; saves rebuild boards from `MapRules` plus `CombatantOnBoard[]`.

#### Scenario: Placing on a free cell succeeds
- **GIVEN** a 3×3 board with no occupants
- **WHEN** `placeCombatant(board, "combatant-1", { x: 1, y: 1 })` is called
- **THEN** it returns `{ ok: true, value }` where `combatantAt(value, { x: 1, y: 1 })` is "combatant-1"

#### Scenario: Placing on an out-of-bounds cell is rejected
- **GIVEN** a 3×3 board
- **WHEN** `placeCombatant(board, "combatant-1", { x: 3, y: 1 })` is called
- **THEN** it returns `{ ok: false, error: "out-of-bounds" }` with no throw

#### Scenario: Placing on a collision cell is rejected
- **GIVEN** a board where `collision[cellIndex({x:0, y:0})] === 1`
- **WHEN** `placeCombatant(board, "combatant-1", { x: 0, y: 0 })` is called
- **THEN** it returns `{ ok: false, error: "blocked-cell" }` with no throw

#### Scenario: Placing on an occupied cell is rejected
- **GIVEN** a board with "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-2", { x: 1, y: 1 })` is called
- **THEN** it returns `{ ok: false, error: "occupied-cell" }` with no throw

#### Scenario: Reusing a combatant id is rejected
- **GIVEN** a board with "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-1", { x: 2, y: 2 })` is called
- **THEN** it returns `{ ok: false, error: "duplicate-combatant-id" }` with no throw

#### Scenario: Empty combatant id is rejected
- **GIVEN** a 3×3 board with no occupants
- **WHEN** `placeCombatant(board, "", { x: 1, y: 1 })` is called
- **THEN** it returns `{ ok: false, error: "invalid-combatant-id" }` with no throw

#### Scenario: Placing on an unknown board is rejected
- **GIVEN** a valid 3×3 board and `clone = { bounds: board.bounds, mapId: board.mapId }` (also any `structuredClone(board)`)
- **WHEN** `placeCombatant(clone, "combatant-1", { x: 1, y: 1 })` is called
- **THEN** it returns `{ ok: false, error: "unknown-board" }` with no throw

#### Scenario: Unknown board is checked before the combatant id
- **GIVEN** a cloned board as above
- **WHEN** `placeCombatant(clone, "", { x: 9, y: 9 })` is called
- **THEN** it returns `{ ok: false, error: "unknown-board" }`

#### Scenario: Empty id is checked before bounds
- **GIVEN** a 3×3 board
- **WHEN** `placeCombatant(board, "", { x: 3, y: 0 })` is called
- **THEN** it returns `{ ok: false, error: "invalid-combatant-id" }`

#### Scenario: Out of bounds wins over a duplicate id
- **GIVEN** a 3×3 board with "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-1", { x: 3, y: 0 })` is called
- **THEN** it returns `{ ok: false, error: "out-of-bounds" }`

#### Scenario: Blocked cell wins over a duplicate id
- **GIVEN** a 3×3 board with `collision` 1 at `{ x: 0, y: 0 }` and "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-1", { x: 0, y: 0 })` is called
- **THEN** it returns `{ ok: false, error: "blocked-cell" }`

#### Scenario: Occupied cell wins over a duplicate id
- **GIVEN** a 3×3 board with "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-1", { x: 1, y: 1 })` is called
- **THEN** it returns `{ ok: false, error: "occupied-cell" }`

#### Scenario: Placement never overwrites an existing occupant
- **GIVEN** a board with "combatant-1" on `{ x: 1, y: 1 }`
- **WHEN** `placeCombatant(board, "combatant-2", { x: 1, y: 1 })` returns ok: false
- **THEN** `combatantAt(board, { x: 1, y: 1 })` is still "combatant-1"

### Requirement: Occupancy queries and determinism (combatantAt, combatantsOnBoard)

The kernel SHALL provide `combatantAt(board, cell)` returning the combatant id on that cell, or `undefined` for a free cell and for any out-of-bounds cell, and `combatantsOnBoard(board)` returning `{ id, cell }[]` sorted by `(cell.y, cell.x)`. Ties on coordinates are impossible because one cell holds at most one combatant. No `Math.random`, `Date.now`, `new Date` or timers. No iteration over `Object.keys` or `Set` insertion order. Repeating the same call returns identical output.

#### Scenario: combatantAt returns the id on an occupied cell
- **GIVEN** a board with "combatant-1" on `{ x: 2, y: 1 }`
- **WHEN** `combatantAt(board, { x: 2, y: 1 })` is called
- **THEN** it returns "combatant-1"

#### Scenario: combatantAt returns undefined on a free cell
- **GIVEN** a 3×3 board with one occupant on `{ x: 1, y: 1 }`
- **WHEN** `combatantAt(board, { x: 0, y: 0 })` is called
- **THEN** it returns undefined

#### Scenario: combatantAt returns undefined out of bounds
- **GIVEN** a 3×3 board
- **WHEN** `combatantAt(board, { x: 5, y: 5 })` is called
- **THEN** it returns undefined

#### Scenario: combatantsOnBoard is sorted by (y, x) regardless of placement order
- **GIVEN** a board where "combatant-a" was placed on `{ x: 0, y: 1 }` first and "combatant-b" on `{ x: 1, y: 0 }` second
- **WHEN** `combatantsOnBoard(board)` is called
- **THEN** the result is `[{ id: "combatant-b", cell: { x: 1, y: 0 } }, { id: "combatant-a", cell: { x: 0, y: 1 } }]`

#### Scenario: Queries on an unknown board return empty results
- **GIVEN** a valid 3×3 board with "combatant-1" on `{ x: 1, y: 1 }` and `clone = { bounds: board.bounds, mapId: board.mapId }`
- **WHEN** `combatantAt(clone, { x: 1, y: 1 })` and `combatantsOnBoard(clone)` are called
- **THEN** `combatantAt` returns undefined and `combatantsOnBoard` returns `[]`, with no throw

#### Scenario: Repeating combatantsOnBoard returns identical output
- **GIVEN** a board with two combatants on distinct cells
- **WHEN** `combatantsOnBoard(board)` is called twice
- **THEN** both calls return the same array order and contents

### Requirement: Debug data exposure

The kernel SHALL expose debug data for the debug overlay through pure functions that return integer-only data, owned by the kernel rather than recomputed by the view.

#### Scenario: LoS visited-cell trace
- **WHEN** a line-of-sight sight query between two cells is computed by the kernel
- **THEN** the kernel returns the ordered visited-cell trace including the visibility outcome, using integer coordinates only

#### Scenario: Influence heatmap
- **WHEN** an influence or threat evaluation context is computed by the kernel
- **THEN** the kernel returns an integer heatmap value for each cell in dense row-major storage

#### Scenario: AI leaf score
- **WHEN** an AI decision context produces a candidate plan and leaf score
- **THEN** the kernel returns integer score components and the tie-broken candidate plan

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

### Requirement: Character equipment and inventory shape

`Character.equipment` SHALL be a readonly partial map from `EquipmentSlot` to `ItemId`, where `EquipmentSlot` is exactly `"weapon" | "armor" | "accessory"` and `ItemId` is a string. An absent slot key means that slot is empty. A key outside `EquipmentSlot` MUST NOT appear in a valid `Character`. `Character.inventory` SHALL be a readonly `ItemId` array of owned, unequipped items, each id appearing at most once, with order preserved.

#### Scenario: Equipment accepts every defined slot

- **GIVEN** a `Character` literal with `equipment: { weapon: "item-sword", armor: "item-vest", accessory: "item-ring" }`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it compiles

#### Scenario: Unknown slot key is invalid

- **GIVEN** a `Character` literal whose `equipment` contains the key `"helmet"`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it fails to compile, because `"helmet"` is not an `EquipmentSlot`

#### Scenario: Empty equipment is valid and every slot reads as empty

- **GIVEN** a `Character` literal with `equipment: {}`
- **WHEN** the literal is type-checked and `equipment.weapon` is read
- **THEN** it compiles and the read is `undefined`

#### Scenario: Equipment value must be an item id

- **GIVEN** a `Character` literal with `equipment: { weapon: 42 }`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it fails to compile, because `42` is not an `ItemId`

#### Scenario: Inventory is a readonly item-id list

- **GIVEN** a `Character` literal with `inventory: ["item-sword", "item-plate"]`
- **WHEN** a mutation such as pushing into `character.inventory` is type-checked
- **THEN** it fails to compile, and the two ids keep the order given

### Requirement: Equip and unequip result envelope

`equipItem` and `unequipItem` SHALL each return a tagged union, either `{ ok: true, value: Character }` or `{ ok: false, error: EquipmentError }`, where `EquipmentError` is the closed string-literal union that the equip and unequip requirements in `progression` define. A success result MUST NOT carry an `error` field, and a failure result MUST NOT carry a `value` field.

#### Scenario: Successful equip returns a Character value and no error

- **GIVEN** a character whose `inventory` contains a catalog item id
- **WHEN** `equipItem` is called with that id
- **THEN** the result has `ok` true, a `value` of type `Character`, and no `error` key

#### Scenario: Rejected equip returns a code and no value

- **GIVEN** a character with an empty `inventory` and no equipped items
- **WHEN** `equipItem` is called with the item id `"item-unknown"`
- **THEN** the result has `ok` false, an `error` that is a member of the closed `EquipmentError` union, and no `value` key

#### Scenario: Rejected unequip returns a code and no value

- **GIVEN** a character with every equipment slot empty
- **WHEN** `unequipItem` is called for the slot `"weapon"`
- **THEN** the result has `ok` false, an `error` that is a member of the closed `EquipmentError` union, and no `value` key

### Requirement: Equip and unequip purity

`equipItem` and `unequipItem` SHALL be pure: the same inputs MUST produce the same result, no input MUST be mutated, and every successful call MUST return a new `Character` with a new `equipment` map and a new `inventory` array. They MUST NOT throw for any input, including non-string item ids and non-string slot ids. They MUST NOT use `Math.random`, `Date.now`, `new Date` or timers.

#### Scenario: Input character is not mutated

- **GIVEN** a character with a recorded projection of its base stats, `equipment` and `inventory`
- **WHEN** a successful `equipItem` call returns
- **THEN** every recorded field of the input character is unchanged

#### Scenario: Repeated calls with equal input produce identical results

- **GIVEN** two characters that are deeply equal
- **WHEN** `equipItem` is called on each with the same item id
- **THEN** both results are deeply equal

#### Scenario: Non-string item id does not throw

- **GIVEN** any character
- **WHEN** `equipItem` is called with the non-string value `42`
- **THEN** the call returns a result and does not throw

#### Scenario: Success returns a new equipment map and inventory array

- **GIVEN** a character with one item in `inventory` and one item equipped in `"armor"`
- **WHEN** `equipItem` succeeds for the inventory item's slot
- **THEN** the returned `equipment` map and `inventory` array are new values, not the input's references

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

### Requirement: Damage on spell cast (castSpell targeting)

The kernel SHALL accept `castSpell(state, spellId, targetId?)` and keep its existing validation and AP deduction unchanged; omitting `targetId` behaves as today. A supplied `targetId` MUST name a living combatant other than the active one, else `invalid-target` with the state unchanged. A valid target loses the spell's fixed integer damage from `character.currentHp`, clamped at 0: spell-strike 4, spell-spark 3, spell-shove 2, spell-burst 6, spell-mend 0. Defeated combatants remain in state.

#### Scenario: Targeted cast applies fixed damage and still deducts AP

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike` (3 AP, damage 4), and `enemy-a` is living at 8 HP
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 3, and `enemy-a`'s `character.currentHp` is 4

#### Scenario: Overkill damage clamps at zero and never goes negative

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-burst` (4 AP, damage 6), and `enemy-a` is living at 2 HP
- **WHEN** `castSpell(state, "spell-burst", "enemy-a")` is called
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 2, and `enemy-a`'s `character.currentHp` is 0, not -4

#### Scenario: Casting without a target is unchanged from the existing contract

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike`, and `enemy-a` is living at 8 HP
- **WHEN** `castSpell(state, "spell-strike")` is called with no `targetId`
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 3, and every combatant keeps its pre-cast `character.currentHp`

#### Scenario: Each catalog spell deals its fixed damage value

- **GIVEN** a player active with 6 AP who knows `spell-spark`, `spell-shove` and `spell-mend`, and an enemy living at 12 HP
- **WHEN** `castSpell(state, "spell-spark", "enemy-a")`, `castSpell(state, "spell-shove", "enemy-a")` and `castSpell(state, "spell-mend", "enemy-a")` are each called on fresh states
- **THEN** the enemy's `character.currentHp` becomes 9, 10 and 12 respectively, and the player's `currentAp` becomes 3, 4 and 2

#### Scenario: A defeated target is rejected with invalid-target

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike`, and `enemy-a` has `character.currentHp` 0
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }`, the player's `currentAp` is still 6, and `enemy-a`'s `character.currentHp` is still 0

#### Scenario: An unknown target id is rejected with invalid-target

- **GIVEN** a started combat where the player is active with 6 AP and knows `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "ghost")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }` with no throw and the state unchanged

#### Scenario: Targeting the active combatant itself is rejected

- **GIVEN** a started combat where the player is active with 6 AP and knows `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "player")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }` with no throw, the player's `currentAp` is 6 and their `character.currentHp` is unchanged

#### Scenario: Existing spell checks run before target validation

- **GIVEN** a started combat where the player is active with 2 AP, knows `spell-strike`, and `enemy-a` has `character.currentHp` 0
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: false, error: "insufficient-ap" }`, proving the AP check wins over `invalid-target`

#### Scenario: An unknown spell still wins over target validation

- **GIVEN** a started combat where the player is active with 6 AP and does not know `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "ghost")` is called
- **THEN** it returns `{ ok: false, error: "spell-not-known" }`

#### Scenario: A targeted cast is pure and returns a new combatants array

- **GIVEN** a started combat projected to `activeId`, `round` and every combatant's AP, MP and HP
- **WHEN** a targeted `castSpell` succeeds
- **THEN** the returned `combatants` array is a different reference from the input's, and every projected input field is unchanged

### Requirement: Combat outcome evaluation (evaluateCombat)

The kernel SHALL provide `evaluateCombat(state)` returning `player-win`, `player-loss` or `ongoing`, pure, integer-only and never throwing. A combatant is defeated when `character.currentHp <= 0`. Precedence is fixed: if the combatant with id `playerId` is absent or defeated the result is `player-loss`; otherwise if every non-player combatant is defeated the result is `player-win`; otherwise `ongoing`. It reads no board, uses no randomness and never mutates state.

#### Scenario: All non-player combatants defeated is a player win

- **GIVEN** a started combat where the player is living and every enemy has `character.currentHp` 0
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-win"`

#### Scenario: A defeated player is a player loss

- **GIVEN** a started combat where the player has `character.currentHp` 0 and at least one enemy is living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`

#### Scenario: Both sides defeated resolves to player loss

- **GIVEN** a started combat where the player has `character.currentHp` 0 and every enemy has `character.currentHp` 0
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`, because the player check runs first

#### Scenario: A living player with a living enemy is ongoing

- **GIVEN** a started combat where the player is living, `enemy-a` has `character.currentHp` 0 and `enemy-b` is living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"ongoing"`

#### Scenario: A state with no non-player combatants is a player win

- **GIVEN** a state whose `combatants` contains only the living player combatant
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-win"`, because every non-player combatant is vacuously defeated

#### Scenario: A state without the player combatant is a player loss

- **GIVEN** a state whose `playerId` names no combatant in `combatants` and whose enemies are all living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`, with no throw

#### Scenario: Evaluation is pure and deterministic

- **GIVEN** a started combat state
- **WHEN** `evaluateCombat(state)` is called twice
- **THEN** both calls return the same string and the input state is unchanged

### Requirement: Combat termination (endCombat)

The kernel SHALL provide `endCombat({ state, outcome, xp })` returning a new `EndCombatResult` or a closed error. Input `CombatState` MUST be validated first — malformed state returns `invalid-combat-state`. The `outcome` MUST be terminal: `player-win` or `player-loss`; `ongoing` returns `invalid-outcome`. On `player-win`: every combatant's `currentMp` is synced back into their `character.currentMp` (MP authority returns to the character sheet at combat end), and XP is awarded to the player character via the existing `awardXp` function. On `player-loss`: every combatant's `currentMp` is synced back into their `character.currentMp`; no XP is awarded. The input state is never mutated; the result is a fresh immutable value carrying `{ outcome, playerCharacter, combatants }`. An atomic `CombatEnded` event (`{ type: 'combat-end', outcome }`) is included in the result envelope. XP award rejection (invalid amount) propagates `awardXp`'s error without throwing.

#### Scenario: Player win — MP synced, XP awarded, terminal outcome returned

- **GIVEN** a valid `CombatState` where `evaluateCombat` returns `player-win`, player combatant at `currentMp: 1`, enemy combatant at `currentMp: 2`, player `character.currentMp: 3`, and `xp: 100`
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-win', xp: 100 }`
- **THEN** the result is `ok: true` with `outcome: 'player-win'`, `playerCharacter.currentMp === 1` (synced from combatant), enemy `character.currentMp === 2` (synced from combatant), player character `experience` increased by 100, and result envelope includes a `CombatEnded` event with `outcome: 'player-win'`

#### Scenario: Player loss — MP synced, no XP awarded, terminal outcome returned

- **GIVEN** a valid `CombatState` where `evaluateCombat` returns `player-loss`, player combatant at `currentMp: 1`, enemy combatant at `currentMp: 2`, player `character.currentMp: 3`, and `xp: 100`
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-loss', xp: 100 }`
- **THEN** the result is `ok: true` with `outcome: 'player-loss'`, `playerCharacter.currentMp === 1` (synced from combatant), enemy `character.currentMp === 2` (synced from combatant), player character `experience` unchanged (no XP awarded), and result envelope includes a `CombatEnded` event with `outcome: 'player-loss'`

#### Scenario: Ongoing outcome is rejected

- **GIVEN** a valid `CombatState` where `evaluateCombat` returns `ongoing`
- **WHEN** `endCombat` is called with `{ state, outcome: 'ongoing', xp: 100 }`
- **THEN** the result is `ok: false` with error `invalid-outcome`

#### Scenario: Invalid combat state is rejected

- **GIVEN** a malformed `CombatState` (missing `playerId` or empty `combatants`)
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-win', xp: 100 }`
- **THEN** the result is `ok: false` with error `invalid-combat-state`

#### Scenario: XP award rejection propagates without throwing

- **GIVEN** a valid `CombatState` where `evaluateCombat` returns `player-win` and `xp: -50` (invalid)
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-win', xp: -50 }`
- **THEN** the result is `ok: false` with error `XP amount must be positive` (from `awardXp` validation), no throw occurs

#### Scenario: Input state is not mutated

- **GIVEN** a valid `CombatState` with player `character.currentMp: 3` and combatant `currentMp: 1`
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-win', xp: 100 }`
- **THEN** the original input `state.playerCharacter.currentMp` remains 3 (unchanged), and the original `state.combatants[0].currentMp` remains 1 (unchanged)

#### Scenario: Result envelope contains fresh immutable arrays and objects

- **GIVEN** a valid `CombatState`
- **WHEN** `endCombat` is called and returns `{ ok: true, value: result }`
- **THEN** `result.combatants` is a new array (not `===` to input `state.combatants`), `result.playerCharacter` is a new object (not `===` to input `state.playerCharacter`), and mutating the result does not affect the input state

### Requirement: Deterministic enemy AI turn (runEnemyTurn)

The kernel SHALL provide `runEnemyTurn(state)` returning `{ ok: true, value: { state, events } }` or a closed error. Errors, first wins: `invalid-combat-state`, `not-enemy-turn`, then `no-living-combatant` from `endTurn`. An active enemy chooses one action, no randomness: among known catalog spells with integer `apCost > 0` and `apCost <= currentAp`, cast the highest fixed-damage one (tie: lowest spell id, UTF-16 code unit) at the living opponent with the lowest id; else end the turn.

#### Scenario: An enemy with an affordable known spell casts it at the player

- **GIVEN** a started combat where `enemy-a` is the active combatant with 6 AP, knows `spell-strike` (3 AP, damage 4), and the player is living at 20 HP
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: true }` whose `value.state` leaves `enemy-a` active with 3 AP and reduces the player's `character.currentHp` to 16

#### Scenario: The highest-damage affordable spell is chosen deterministically

- **GIVEN** an active enemy with 6 AP that knows `spell-shove`, `spell-strike` and `spell-burst`
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy casts `spell-burst` (6 damage, 4 AP): its AP becomes 2 and the player loses 6 HP

#### Scenario: Unaffordable spells are ignored

- **GIVEN** an active enemy with 3 AP that knows `spell-mend` (4 AP) and `spell-shove` (2 AP)
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy casts `spell-shove` (2 damage): its AP becomes 1 and the player loses 2 HP

#### Scenario: An enemy that cannot afford any known spell ends its turn

- **GIVEN** an active `enemy-a` with 2 AP that knows only `spell-burst` (4 AP), with the player living
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: true }` with the player active again, the round incremented to 2, and no HP change

#### Scenario: An enemy with no known catalog spell ends its turn

- **GIVEN** an active enemy with 6 AP whose known spells are empty, or contain only an id absent from the catalog
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy ends its turn and no HP changes

#### Scenario: An enemy never targets another enemy

- **GIVEN** two living enemies `enemy-a` (8 HP) and `enemy-b` (active, knows `spell-strike`), with the player living
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the player loses 4 HP and both enemy combatants keep their HP

#### Scenario: With no living opponent the enemy ends its turn

- **GIVEN** an active enemy knowing `spell-strike` and a player whose `character.currentHp` is 0
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "no-living-combatant" }`, propagated from `endTurn`, with no HP change

#### Scenario: A player active turn is rejected

- **GIVEN** a started combat where the player is the active combatant
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "not-enemy-turn" }` with no throw

#### Scenario: A malformed state is rejected before the turn check

- **GIVEN** a state whose `activeIndex` is 99 while `turnOrder` holds two ids
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

#### Scenario: Enemy turn outcome is independent of enemy input order

- **GIVEN** two started combats with the same player and the same enemies `enemy-a` and `enemy-b` supplied in opposite orders, both advanced to `enemy-a`
- **WHEN** `runEnemyTurn` is called on each
- **THEN** the two results have identical `activeId`, `round`, combatant AP/HP projections and `events`

#### Scenario: The input state is not mutated

- **GIVEN** a started combat with a recorded projection of `activeIndex`, `round` and combatant AP/HP
- **WHEN** `runEnemyTurn` returns `{ ok: true }`
- **THEN** every recorded field of the input state is unchanged

### Requirement: Enemy AI action events

`runEnemyTurn` SHALL return the ordered `events` its action emitted: `{ type: "spell-cast", combatantId, spellId, targetId, apCost }`, `{ type: "damage", combatantId, amount, hpAfter }`, `{ type: "turn-end", fromId, toId, round }`, `{ type: "combat-end", outcome }`. A cast emits `spell-cast`, then `damage` only when `amount > 0` (`amount` is HP actually removed), then `combat-end` unless the outcome is `ongoing`. An end turn emits `turn-end`, then `combat-end` unless `ongoing`.

#### Scenario: A damaging cast emits spell-cast then damage

- **GIVEN** an active enemy with 6 AP that knows `spell-strike` casting at a living player at 20 HP
- **WHEN** `runEnemyTurn` succeeds
- **THEN** `events` is `[{ type: "spell-cast", combatantId: "enemy-a", spellId: "spell-strike", targetId: "player", apCost: 3 }, { type: "damage", combatantId: "player", amount: 4, hpAfter: 16 }]`

#### Scenario: A zero-damage cast emits no damage event

- **GIVEN** an active enemy with 6 AP that knows `spell-mend` (4 AP, damage 0) casting at a living player
- **WHEN** `runEnemyTurn` succeeds
- **THEN** `events` contains exactly one entry, `{ type: "spell-cast", combatantId: "enemy-a", spellId: "spell-mend", targetId: "player", apCost: 4 }`

#### Scenario: Clamped damage reports the HP actually removed

- **GIVEN** an active enemy with 6 AP that knows `spell-strike` casting at a player with 3 HP
- **WHEN** `runEnemyTurn` succeeds
- **THEN** the `damage` event has `amount` 3 and `hpAfter` 0, and the last event is `{ type: "combat-end", outcome: "player-loss" }`

#### Scenario: Ending a turn emits turn-end with the new active id and round

- **GIVEN** an active enemy with 2 AP that knows only `spell-burst`, with the player living
- **WHEN** `runEnemyTurn` succeeds by ending the turn
- **THEN** `events` is `[{ type: "turn-end", fromId: "enemy-a", toId: "player", round: 2 }]`

#### Scenario: Event order is stable for repeated calls

- **GIVEN** two deeply equal states whose active combatant is an enemy
- **WHEN** `runEnemyTurn` is called on each
- **THEN** the two `events` arrays are deeply equal, element by element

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

#### Scenario: View move command binds to spendMpToMoveInCombat

- **WHEN** the view's game loop applies a `move` command carrying path `[{ x: 2, y: 1 }, { x: 3, y: 1 }]` while it is the player's turn
- **THEN** `spendMpToMoveInCombat(state, path, playerId)` is called with that path and the player's combatant id, the player's position becomes `{ x: 3, y: 1 }`, and `currentMp` is reduced by 2

#### Scenario: Invalid move path returns an error without mutating state

- **WHEN** the view's game loop applies a `move` command whose path exceeds the active combatant's `currentMp`
- **THEN** `spendMpToMoveInCombat` returns `{ ok: false, error: "insufficient-mp" }` and the input state is unchanged

### Requirement: startCombat called by overworld phase with encounter-derived data
The `startCombat` function SHALL be called by the overworld phase's `engageMonster` function with `mapRules` from the selected combat map, the player character from `OverworldState.player`, and enemies from `MonsterGroup.enemies`. The call site is deterministic: combat map selected by prefix match or registry order, player placed on first free team A spawn, enemies placed on team B spawns in ascending id order. This requirement documents the call contract for traceability; it does not change `startCombat` behavior.

#### Scenario: startCombat receives encounter-derived parameters
- **GIVEN** an overworld encounter with player, monster group, and selected combat map
- **WHEN** `engageMonster` calls `startCombat`
- **THEN** `startCombat` receives `mapRules` from the selected combat map, `player` from `OverworldState.player`, and `enemies` from `MonsterGroup.enemies` in ascending id order
