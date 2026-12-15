/**
 * Deterministic enemy AI turn: runEnemyTurn.
 *
 * One call performs exactly one action for the active enemy (design D4):
 * - cast the affordable known catalog spell with the highest fixed damage
 *   (ties break on the lowest spell id in UTF-16 code-unit order) at the living
 *   opponent with the lowest id; or
 * - end the turn when no spell can be afforded.
 *
 * Errors, first failure wins: `invalid-combat-state` (bad active combatant),
 * `not-enemy-turn` (player is active), then `endTurn`'s error propagated.
 *
 * The returned state is new; the input is never mutated. Events are a fresh frozen
 * array in fixed order (design D5).
 */

import type { CombatEvent, CombatState, EnemyTurnResult } from './types';
import { getActiveCombatant } from './get-active-combatant';
import { endTurn } from './end-turn';
import { castSpell } from './cast-spell';
import { evaluateCombat } from './evaluate-combat';
import { getSpellDamage } from './spell-damage';
import { turnOrderComparator } from './turn-order';
import { getSpell } from '../spells/catalog';

type SpellChoice = {
  readonly spellId: string;
  readonly apCost: number;
  readonly damage: number;
};

/**
 * Ends the active combatant's turn, emitting `turn-end` and, when the fight is over,
 * `combat-end`. Propagates `endTurn` errors unchanged.
 */
function endTurnWithEvents(state: CombatState, fromId: string): EnemyTurnResult {
  const endResult = endTurn(state);
  if (!endResult.ok) {
    return { ok: false, error: endResult.error };
  }
  const nextState = endResult.value;
  const toId = nextState.turnOrder[nextState.activeIndex] ?? fromId;

  const events: CombatEvent[] = [{ type: 'turn-end', fromId, toId, round: nextState.round }];
  const outcome = evaluateCombat(nextState);
  if (outcome !== 'ongoing') {
    events.push({ type: 'combat-end', outcome });
  }

  return { ok: true, value: { state: nextState, events: Object.freeze(events) } };
}

/**
 * Chooses the highest-damage affordable known catalog spell, or `undefined` when the
 * enemy knows no castable spell. Candidate order follows `character.spells`; the
 * comparison makes the result independent of that order.
 */
function chooseSpell(enemySpells: readonly string[], currentAp: number): SpellChoice | undefined {
  let best: SpellChoice | undefined;
  for (const spellId of enemySpells) {
    const spell = getSpell(spellId);
    if (!spell || !Number.isInteger(spell.apCost) || spell.apCost <= 0) {
      continue;
    }
    if (spell.apCost > currentAp) {
      continue;
    }
    const damage = getSpellDamage(spellId);
    const isBetter =
      best === undefined ||
      damage > best.damage ||
      (damage === best.damage && turnOrderComparator(spellId, best.spellId) < 0);
    if (isBetter) {
      best = { spellId, apCost: spell.apCost, damage };
    }
  }
  return best;
}

/**
 * Picks the living player-side id with the lowest UTF-16 code-unit order, or
 * `undefined` when the player combatant is absent or defeated.
 */
function chooseOpponent(state: CombatState): string | undefined {
  let opponentId: string | undefined;
  for (const combatant of state.combatants) {
    if (combatant.id !== state.playerId || combatant.character.currentHp <= 0) {
      continue;
    }
    if (opponentId === undefined || turnOrderComparator(combatant.id, opponentId) < 0) {
      opponentId = combatant.id;
    }
  }
  return opponentId;
}

export function runEnemyTurn(state: CombatState): EnemyTurnResult {
  // 1. Resolve the active combatant
  const activeResult = getActiveCombatant(state);
  if (!activeResult.ok) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  const active = activeResult.value;

  // 2. Only enemy turns are handled here
  if (active.id === state.playerId) {
    return { ok: false, error: 'not-enemy-turn' };
  }

  // 3. No living opponent: end the turn and propagate `endTurn`'s error
  const opponentId = chooseOpponent(state);
  if (opponentId === undefined) {
    return endTurnWithEvents(state, active.id);
  }

  const opponent = state.combatants.find((c) => c.id === opponentId);
  if (!opponent) {
    return { ok: false, error: 'invalid-combat-state' };
  }

  // 4. Cast when a spell is affordable; otherwise end the turn
  const choice = chooseSpell(active.character.spells, active.currentAp);
  if (choice === undefined) {
    return endTurnWithEvents(state, active.id);
  }

  const hpBefore = opponent.character.currentHp;
  const castResult = castSpell(state, choice.spellId, opponent.id);
  if (!castResult.ok) {
    // Unreachable: the candidate filters establish every `castSpell` precondition.
    return { ok: false, error: 'invalid-combat-state' };
  }
  const nextState = castResult.value;
  const targetAfter = nextState.combatants.find((c) => c.id === opponent.id);
  const hpAfter = targetAfter ? targetAfter.character.currentHp : hpBefore;
  const amount = hpBefore - hpAfter;

  const events: CombatEvent[] = [
    {
      type: 'spell-cast',
      combatantId: active.id,
      spellId: choice.spellId,
      targetId: opponent.id,
      apCost: choice.apCost,
    },
  ];
  if (amount > 0) {
    events.push({ type: 'damage', combatantId: opponent.id, amount, hpAfter });
  }

  const outcome = evaluateCombat(nextState);
  if (outcome !== 'ongoing') {
    events.push({ type: 'combat-end', outcome });
  }

  return { ok: true, value: { state: nextState, events: Object.freeze(events) } };
}
