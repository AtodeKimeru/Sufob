/**
 * Turn advance: endTurn.
 *
 * Advances the active combatant to the next living combatant in turn order.
 * Returns a new CombatState or an error.
 */

import type { Combatant, CombatState } from './types';
import { BASE_AP, BASE_MP } from './types';

export type EndTurnError = 'no-living-combatant' | 'invalid-combat-state';

export type EndTurnResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: EndTurnError };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isValidCombatState(state: any): state is CombatState {
  return (
    state &&
    typeof state === 'object' &&
    Array.isArray(state.turnOrder) &&
    typeof state.activeIndex === 'number' &&
    typeof state.round === 'number' &&
    Array.isArray(state.combatants) &&
    state.activeIndex >= 0 &&
    state.activeIndex < state.turnOrder.length &&
    state.turnOrder.every((id: string) => state.combatants.some((c: Combatant) => c.id === id))
  );
}

/**
 * Creates a new combatant with refreshed AP/MP.
 */
function refreshCombatant(combatant: Combatant): Combatant {
  return {
    id: combatant.id,
    character: combatant.character,
    currentAp: BASE_AP,
    currentMp: BASE_MP,
  };
}

/**
 * Finds the next living combatant index, starting from startIndex.
 * Scans at most turnOrder.length - 1 steps with wraparound.
 * Returns { index, wrapped } where wrapped is true if we wrapped past the end.
 */
function findNextLiving(
  turnOrder: readonly string[],
  combatants: readonly Combatant[],
  startIndex: number
): { index: number; wrapped: boolean } | null {
  const len = turnOrder.length;
  if (len === 0) return null;

  let index = startIndex;
  let wrapped = false;
  let steps = 0;
  const maxSteps = len - 1;

  while (steps < maxSteps) {
    index = (index + 1) % len;
    if (index === 0) {
      wrapped = true;
    }

    const combatantId = turnOrder[index];
    const combatant = combatants.find((c) => c.id === combatantId);

    if (combatant && combatant.character.currentHp > 0) {
      return { index, wrapped };
    }

    steps += 1;
  }

  return null;
}

export function endTurn(state: CombatState): EndTurnResult {
  // Validate state
  if (!isValidCombatState(state)) {
    return { ok: false, error: 'invalid-combat-state' };
  }

  const outgoingId = state.turnOrder[state.activeIndex];

  // Find next living combatant
  const next = findNextLiving(state.turnOrder, state.combatants, state.activeIndex);

  if (!next) {
    return { ok: false, error: 'no-living-combatant' };
  }

  const { index: newActiveIndex, wrapped } = next;
  const newActiveId = state.turnOrder[newActiveIndex];

  // Build new combatants array:
  // 1. Sync outgoing active combatant's currentMp back to character sheet.
  // 2. Refresh the new active combatant to BASE_AP / BASE_MP.
  // 3. All other combatants unchanged.
  const newCombatants = state.combatants.map((c) => {
    if (c.id === outgoingId) {
      // Sync MP back to character sheet before leaving turn
      return {
        ...c,
        character: { ...c.character, currentMp: c.currentMp },
      };
    }
    if (c.id === newActiveId) {
      return refreshCombatant(c);
    }
    return c;
  });

  const newState: CombatState = {
    playerId: state.playerId,
    combatants: Object.freeze(newCombatants),
    turnOrder: state.turnOrder,
    activeIndex: newActiveIndex,
    round: state.round + (wrapped ? 1 : 0),
    board: state.board,
  };

  return { ok: true, value: Object.freeze(newState) };
}
