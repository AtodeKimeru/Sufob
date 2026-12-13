/**
 * Spell casting: castSpell.
 *
 * Validates spell knowledge and AP cost for the active combatant.
 * Deducts AP cost on success.
 */

import type { CombatState, SpellCastResult } from './types';
import { getActiveCombatant } from './get-active-combatant';
import { getSpell } from '../spells/catalog';

export function castSpell(state: CombatState, spellId: string): SpellCastResult {
  // 1. Get active combatant
  const activeResult = getActiveCombatant(state);
  if (!activeResult.ok) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  const activeCombatant = activeResult.value;

  // 2. Look up the spell in the catalog
  const spell = getSpell(spellId);
  if (!spell) {
    return { ok: false, error: 'spell-not-known' };
  }

  // 2.5. Validate the spell's AP cost is a positive integer.
  // A zero or negative cost would not consume AP (or would increase it),
  // so such a spell cannot be cast.
  if (!Number.isInteger(spell.apCost) || spell.apCost <= 0) {
    return { ok: false, error: 'invalid-combat-state' };
  }

  // 3. Validate spell knowledge
  const isKnown = activeCombatant.character.spells.includes(spellId);
  if (!isKnown) {
    return { ok: false, error: 'spell-not-known' };
  }

  // 4. Validate AP cost
  if (activeCombatant.currentAp < spell.apCost) {
    return { ok: false, error: 'insufficient-ap' };
  }

  // 5. Build new combatants array with updated AP
  const newCombatants = state.combatants.map((c) => {
    if (c.id === activeCombatant.id) {
      return {
        ...c,
        currentAp: c.currentAp - spell.apCost,
      };
    }
    return c;
  });

  // 6. Build new state
  const newState: CombatState = {
    ...state,
    combatants: Object.freeze(newCombatants),
  };

  return { ok: true, value: Object.freeze(newState) };
}
