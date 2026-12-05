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

### Requirement: Grid model (Cell, GridBounds, isInBounds, cellIndex)

The kernel SHALL model a square orthogonal cell as `{ x: number; y: number }` with integer fields, model map bounds as `{ width: number; height: number }` with positive safe integers each ≤ 256, and provide pure queries `isInBounds(bounds, cell)` and `cellIndex(bounds, cell)`. Rounding: none; these are exact integer comparisons and `y * width + x`. Out-of-bounds coordinates are not cells.

#### Scenario: Origin cell is in bounds
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: 0, y: 0 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns true

#### Scenario: Middle cell is in bounds
- **GIVEN** bounds `{ width: 10, height: 10 }` and cell `{ x: 5, y: 5 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns true

#### Scenario: Negative x is out of bounds
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: -1, y: 0 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns false

#### Scenario: x equal to width is out of bounds
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: 5, y: 0 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns false

#### Scenario: y equal to height is out of bounds
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: 0, y: 5 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns false

#### Scenario: Non-integer coordinate is out of bounds
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: 1.5, y: 0 }`
- **WHEN** `isInBounds(bounds, cell)` is called
- **THEN** it returns false

#### Scenario: cellIndex returns row-major index
- **GIVEN** bounds `{ width: 10, height: 10 }` and cell `{ x: 3, y: 2 }`
- **WHEN** `cellIndex(bounds, cell)` is called
- **THEN** it returns 23

#### Scenario: cellIndex of the last cell
- **GIVEN** bounds `{ width: 10, height: 10 }` and cell `{ x: 9, y: 9 }`
- **WHEN** `cellIndex(bounds, cell)` is called
- **THEN** it returns 99

#### Scenario: cellIndex is undefined for an out-of-bounds cell
- **GIVEN** bounds `{ width: 5, height: 5 }` and cell `{ x: 5, y: 5 }`
- **WHEN** `cellIndex(bounds, cell)` is called
- **THEN** it returns undefined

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
