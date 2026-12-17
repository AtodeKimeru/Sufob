import { awardXp } from '../progression/progression';
import type {
  CombatState,
  Combatant,
  CombatEvent,
  EndCombatInput,
  EndCombatResult,
  EndCombatError,
} from './types';

/**
 * Validates that the combat state has required structure.
 */
function validateCombatState(state: CombatState): EndCombatError | null {
  if (!state.playerId || typeof state.playerId !== 'string') {
    return 'invalid-combat-state';
  }
  if (!Array.isArray(state.combatants) || state.combatants.length === 0) {
    return 'invalid-combat-state';
  }
  const playerExists = state.combatants.some((c) => c.id === state.playerId);
  if (!playerExists) {
    return 'invalid-combat-state';
  }
  return null;
}

/**
 * Ends a combat, syncing MP back to characters and awarding XP on player win.
 *
 * @param input - Combat state, terminal outcome, and XP amount
 * @returns Fresh immutable result with outcome, updated player character, updated combatants, and CombatEnded event
 */
export function endCombat(input: EndCombatInput): EndCombatResult {
  const { state, outcome, xp } = input;

  // Validate state first
  const stateError = validateCombatState(state);
  if (stateError) {
    return { ok: false, error: stateError };
  }

  // Validate outcome is terminal
  if (outcome === 'ongoing') {
    return { ok: false, error: 'invalid-outcome' };
  }

  // Sync MP for all combatants: produce new Combatant with updated Character.currentMp
  const syncedCombatants: Combatant[] = state.combatants.map((combatant) => ({
    ...combatant,
    character: {
      ...combatant.character,
      currentMp: combatant.currentMp,
    },
  }));

  // Locate the player combatant (by playerId) - validated to exist by validateCombatState
  const playerCombatant = syncedCombatants.find((c) => c.id === state.playerId);
  if (!playerCombatant) {
    // This should never happen due to validateCombatState, but satisfies TypeScript
    return { ok: false, error: 'invalid-combat-state' };
  }
  let playerCharacter = playerCombatant.character;

  // On player win, award XP
  if (outcome === 'player-win') {
    const xpResult = awardXp(playerCharacter, xp);
    if (!xpResult.ok) {
      return { ok: false, error: xpResult.error };
    }
    playerCharacter = xpResult.value;
  }
  // On player loss, no XP awarded; playerCharacter already has synced MP

  // Build CombatEnded event
  const event: CombatEvent = {
    type: 'combat-end',
    outcome,
  };

  // Return fresh immutable result
  return {
    ok: true,
    value: {
      outcome,
      playerCharacter,
      combatants: syncedCombatants,
      event,
    },
  };
}
