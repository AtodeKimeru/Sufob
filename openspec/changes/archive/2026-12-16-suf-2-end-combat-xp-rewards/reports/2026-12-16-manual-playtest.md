=== 1. Start Combat ===
Player Combatant MP: 3
Player Character MP: 1
Enemy Combatant MP: 2
Enemy Character MP: 2
Active: player

Expected: Player Combatant MP = 3 (overridden), Character MP = 1 (unchanged)
Expected: Enemy Combatant MP = 2 (synced), Character MP = 2 (unchanged)

=== 2. Player moves 2 steps (spendMpToMoveInCombat) ===
Player Combatant MP: 1
Player Character MP: 1

Expected: Player Combatant MP = 1 (spent 2), Character MP = 1 (unchanged)

=== 3. End Turn (MP sync back to character sheet) ===
Active: enemy-a
Player Combatant MP: 1
Player Character MP: 1
Enemy Combatant MP: 3
Enemy Character MP: 2

Expected: Player Character MP = 1 (synced from combatant)
Expected: Enemy active with Combatant MP = 3 (overridden)

=== 4. Enemy moves 1 step south (4,1) -> (4,2) ===
Enemy Combatant MP: 2
Enemy Character MP: 2

=== 5. End Turn (enemy MP sync back) ===
Active: player
Enemy Character MP: 2
Player Character MP: 1

PLAYTEST PASSED: All MP sync behaviors verified.

===============================================================
=== PLAYER WIN: endCombat with player-win, XP = 50 ===
===============================================================

Before endCombat:
  Player Combatant MP: 3
  Player Character MP: 1
  Enemy Combatant MP: 2
  Enemy Character MP: 2
  Player Experience: 0

After endCombat (player-win):
  Outcome: player-win
  Player Character MP: 3
  Player Character Experience: 50
  Combatants:
    player: combatant MP=3, character MP=3, XP=0
    enemy-a: combatant MP=2, character MP=2, XP=0
  Event: {"type":"combat-end","outcome":"player-win"}

PLAYER WIN TEST PASSED: MP synced, XP awarded, CombatEnded event returned.

===============================================================
=== PLAYER LOSS: endCombat with player-loss, XP = 50 (ignored) ===
===============================================================

Before endCombat (player-loss):
  Player Combatant MP: 2
  Player Character MP: 1
  Enemy Combatant MP: 2
  Enemy Character MP: 2
  Player Experience: 0

After endCombat (player-loss):
  Outcome: player-loss
  Player Character MP: 2
  Player Character Experience: 0
  Combatants:
    player: combatant MP=2, character MP=2, XP=0
    enemy-a: combatant MP=2, character MP=2, XP=0
  Event: {"type":"combat-end","outcome":"player-loss"}

PLAYER LOSS TEST PASSED: MP synced, NO XP awarded, CombatEnded event returned.

===============================================================
ALL PLAYTESTS PASSED!
===============================================================
