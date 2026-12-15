/**
 * Combat outcome: evaluateCombat.
 *
 * Total pure query: never throws, never mutates, reads only `playerId` and each
 * combatant's `character.currentHp` (no board, no randomness, integers only).
 *
 * Precedence (design D3):
 * 1. Player combatant absent or defeated -> player-loss (a mutual kill is a loss).
 * 2. Every non-player combatant defeated -> player-win (vacuously true with none).
 * 3. Otherwise -> ongoing.
 */

import type { CombatOutcome, CombatState } from './types';

export function evaluateCombat(state: CombatState): CombatOutcome {
  const player = state.combatants.find((c) => c.id === state.playerId);
  if (!player || player.character.currentHp <= 0) {
    return 'player-loss';
  }

  const livingEnemy = state.combatants.some(
    (c) => c.id !== state.playerId && c.character.currentHp > 0
  );
  return livingEnemy ? 'ongoing' : 'player-win';
}
