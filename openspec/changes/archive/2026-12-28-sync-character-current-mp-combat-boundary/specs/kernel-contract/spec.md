# Spec Delta

## MODIFIED Requirements

### Requirement: Turn advance (endTurn)
The kernel SHALL provide `endTurn(state)` returning a new state or a closed error. From one step after `activeIndex`, scanning at most `turnOrder.length - 1` steps with wraparound, it SHALL activate the first combatant whose `character.currentHp > 0` and refresh only it to 6 AP and 3 MP, absolutely. The round SHALL increase by 1 exactly when the scan wraps past the last index. With no other living combatant it MUST return `no-living-combatant`; a malformed state returns `invalid-combat-state`. On success, `endTurn` SHALL sync the outgoing active combatant's `currentMp` back to their `character.currentMp` before advancing, so the character sheet reflects combat MP expenditure.

#### Scenario: Outgoing active combatant MP is synced back to character sheet
- **GIVEN** a started combat where the player has spent 2 MP (combatant `currentMp: 1`, character sheet `currentMp: 3`)
- **WHEN** `endTurn` is called and advances to an enemy
- **THEN** the player's `character.currentMp` becomes 1 (the combatant's remaining MP), and the new active enemy has 3 MP

### Requirement: Combat termination (endCombat)
The kernel SHALL provide `endCombat({ state, outcome, xp })` returning a new `EndCombatResult` or a closed error. Input `CombatState` MUST be validated first — malformed state returns `invalid-combat-state`. The `outcome` MUST be terminal: `player-win` or `player-loss`; `ongoing` returns `invalid-outcome`. On `player-win`: every combatant's `currentMp` is synced back into their `character.currentMp` (MP authority returns to the character sheet at combat end), and XP is awarded to the player character via the existing `awardXp` function. On `player-loss`: every combatant's `currentMp` is synced back into their `character.currentMp`; no XP is awarded. The input state is never mutated; the result is a fresh immutable value carrying `{ outcome, playerCharacter, combatants }`. An atomic `CombatEnded` event (`{ type: 'combat-end', outcome }`) is included in the result envelope. XP award rejection (invalid amount) propagates `awardXp`'s error without throwing.

#### Scenario: Player win — MP synced, XP awarded, terminal outcome returned
- **GIVEN** a valid `CombatState` where `evaluateCombat` returns `player-win`, player combatant at `currentMp: 1`, enemy combatant at `currentMp: 2`, player `character.currentMp: 3`, and `xp: 100`
- **WHEN** `endCombat` is called with `{ state, outcome: 'player-win', xp: 100 }`
- **THEN** the result is `ok: true` with `outcome: 'player-win'`, `playerCharacter.currentMp === 1` (synced from combatant), enemy `character.currentMp === 2` (synced from combatant), player character `experience` increased by 100, and result envelope includes a `CombatEnded` event with `outcome: 'player-win'`
