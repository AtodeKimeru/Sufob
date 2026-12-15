# Spec Delta

## ADDED Requirements

### Requirement: startCombat called by overworld phase with encounter-derived data
The `startCombat` function SHALL be called by the overworld phase's `engageMonster` function with `mapRules` from the selected combat map, the player character from `OverworldState.player`, and enemies from `MonsterGroup.enemies`. The call site is deterministic: combat map selected by prefix match or registry order, player placed on first free team A spawn, enemies placed on team B spawns in ascending id order. This requirement documents the call contract for traceability; it does not change `startCombat` behavior.

#### Scenario: startCombat receives encounter-derived parameters
- **GIVEN** an overworld encounter with player, monster group, and selected combat map
- **WHEN** `engageMonster` calls `startCombat`
- **THEN** `startCombat` receives `mapRules` from the selected combat map, `player` from `OverworldState.player`, and `enemies` from `MonsterGroup.enemies` in ascending id order

