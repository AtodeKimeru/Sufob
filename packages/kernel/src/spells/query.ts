import type { Character } from '../character/character';
import type { KnownSpell } from './types';
import { spellCatalog } from './catalog';

/**
 * Query known spells from a character.
 * Returns a new array with each known spell's id, name, and apCost in catalog order.
 *
 * - Iterates the catalog in catalog order
 * - Emits one entry per catalog spell whose id appears in character.spells
 * - Dedupes stored ids (via Set membership check)
 * - Ignores ids absent from the catalog (never throws)
 * - Never mutates the input character
 */
export function listKnownSpells(character: Character): KnownSpell[] {
  const knownIds = new Set(character.spells);

  return spellCatalog
    .filter((spell) => knownIds.has(spell.id))
    .map((spell) => ({
      id: spell.id,
      name: spell.name,
      apCost: spell.apCost,
    }));
}
