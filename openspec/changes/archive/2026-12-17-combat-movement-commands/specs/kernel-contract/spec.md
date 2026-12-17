# Spec Delta

## MODIFIED Requirements

### Requirement: Combat movement operation (spendMpToMoveInCombat)

The kernel SHALL provide `spendMpToMoveInCombat(state, path)` returning a new `CombatState` or an error. `path` is a `Cell[]` of adjacent cells from the active combatant's current position to a target cell. The function SHALL validate that the active combatant has sufficient `currentMp` for the path length (each step costs 1 MP), that each step is to a free, in-bounds, non-blocked cell, and that the path is contiguous. On success it SHALL deduct the path length from the active combatant's `currentMp`, move the combatant along the path on the board, and return the new state. Errors, first wins: `invalid-combat-state`, `not-active-combatant-turn` (only the active combatant may move), `insufficient-mp`, `invalid-path` (non-contiguous, out-of-bounds, blocked, or occupied intermediate cells), `target-occupied` (final cell occupied). The function MUST NOT modify `character.currentMp` directly; only `Combatant.currentMp` changes. The input state MUST NOT be mutated.

This requirement already exists in `kernel-contract`. This delta documents the view-side binding: the view's `move` command carries a `Cell[]` path and is applied by calling `spendMpToMoveInCombat(state, path, playerId)` from the game loop. No requirement text changes; only the call-site documentation is added here.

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
