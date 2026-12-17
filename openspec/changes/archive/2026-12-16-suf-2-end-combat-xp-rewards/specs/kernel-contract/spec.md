# Spec Delta

## ADDED Requirements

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
