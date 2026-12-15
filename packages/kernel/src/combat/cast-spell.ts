/**
 * Spell casting: castSpell.
 *
 * Validates spell knowledge and AP cost for the active combatant, deducts AP on
 * success and — when a `targetId` is supplied — applies the spell's fixed damage
 * to a living, non-self target (clamped at 0 HP).
 *
 * Validation order is fixed (design D2), first failure wins:
 * 1. active combatant resolves            -> invalid-combat-state
 * 2. catalog entry exists                 -> spell-not-known
 * 3. catalog apCost is a positive integer -> invalid-combat-state
 * 4. active combatant knows the spell     -> spell-not-known
 * 5. active combatant can pay the cost    -> insufficient-ap
 * 6. target (only when supplied) is a living non-self combatant -> invalid-target
 *
 * Omitting `targetId` keeps the pre-SUF-52 behaviour byte-for-byte: AP is deducted
 * and no HP changes.
 */

import type { Combatant, CombatState, SpellCastResult } from './types';
import { getActiveCombatant } from './get-active-combatant';
import { getSpellDamage } from './spell-damage';
import { getSpell } from '../spells/catalog';

export function castSpell(state: CombatState, spellId: string, targetId?: string): SpellCastResult {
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

  // 5. Validate the target, but only when one was supplied. A rejected target
  // returns no state, so no AP can be spent on an invalid cast.
  let target: Combatant | undefined;
  if (targetId !== undefined) {
    target = state.combatants.find((c) => c.id === targetId);
    if (!target || target.id === activeCombatant.id || target.character.currentHp <= 0) {
      return { ok: false, error: 'invalid-target' };
    }
  }

  // 6. Build a new combatants array: a new active combatant (AP spent) and, when
  // targeted, a new target (HP reduced, clamped at 0). Every other combatant is
  // reused unchanged, and the input state is never mutated.
  const damage = target ? getSpellDamage(spellId) : 0;
  const newCombatants = state.combatants.map((c) => {
    if (c.id === activeCombatant.id) {
      return {
        ...c,
        currentAp: c.currentAp - spell.apCost,
      };
    }
    if (target && c.id === target.id) {
      const hpAfter = c.character.currentHp < damage ? 0 : c.character.currentHp - damage;
      return {
        ...c,
        character: {
          ...c.character,
          currentHp: hpAfter,
        },
      };
    }
    return c;
  });

  // 7. Build new state
  const newState: CombatState = {
    ...state,
    combatants: Object.freeze(newCombatants),
  };

  return { ok: true, value: Object.freeze(newState) };
}
