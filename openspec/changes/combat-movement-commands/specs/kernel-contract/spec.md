# Spec Delta

## MODIFIED Requirements

### Requirement: Combat movement operation (spendMpToMoveInCombat)

The kernel SHALL provide `spendMpToMoveInCombat(state, path)` returning a new `CombatState` or an error. `path` is a `Cell[]` of adjacent cells from the active combatant's current position to a target cell. The function SHALL validate that the active combatant has sufficient `currentMp` for the path length (each step costs 1 MP), that each step is to a free, in-bounds, non-blocked cell, and that the path is contiguous. On success it SHALL deduct the path length from the active combatant's `currentMp`, move the combatant along the path on the board, and return the new state. Errors, first wins: `invalid-combat-state`, `not-active-combatant-turn` (only the active combatant may move), `insufficient-mp`, `invalid-path` (non-contiguous, out-of-bounds, blocked, or occupied intermediate cells), `target-occupied` (final cell occupied). The function MUST NOT modify `character.currentMp` directly; only `Combatant.currentMp` changes. The input state MUST NOT be mutated.

This requirement already exists in `kernel-contract`. This delta documents the view-side binding: the view's `move` command carries a `Cell[]` path and is applied by calling `spendMpToMoveInCombat(state, path)` from the game loop. No requirement text changes; only the call-site documentation is added here.

#### Scenario: View move command binds to spendMpToMoveInCombat

- **WHEN** the view's game loop applies a `move` command carrying path `[{ x: 2, y: 1 }, { x: 3, y: 1 }]` while it is the player's turn
- **THEN** `spendMpToMoveInCombat(state, path, playerId)` is called with that path and the player's combatant id, the player's position becomes `{ x: 3, y: 1 }`, and `currentMp` is reduced by 2

#### Scenario: Invalid move path returns an error without mutating state

- **WHEN** the view's game loop applies a `move` command whose path exceeds the active combatant's `currentMp`
- **THEN** `spendMpToMoveInCombat` returns `{ ok: false, error: "insufficient-mp" }` and the input state is unchanged