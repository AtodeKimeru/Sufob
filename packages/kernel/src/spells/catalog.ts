import type { SpellCatalogEntry } from './types';

/**
 * Static immutable spell catalog.
 *
 * Catalog order: ascending unlockLevel, then ascending id.
 * With the current five entries, unlockLevel is unique,
 * so the id tie-break is defined for future entries but has no present fixture case.
 */
const _spellCatalog: SpellCatalogEntry[] = [
  Object.freeze({ id: 'spell-strike', name: 'Strike', apCost: 3, unlockLevel: 1 }),
  Object.freeze({ id: 'spell-spark', name: 'Spark', apCost: 3, unlockLevel: 3 }),
  Object.freeze({ id: 'spell-mend', name: 'Mend', apCost: 4, unlockLevel: 5 }),
  Object.freeze({ id: 'spell-shove', name: 'Shove', apCost: 2, unlockLevel: 7 }),
  Object.freeze({ id: 'spell-burst', name: 'Burst', apCost: 4, unlockLevel: 9 }),
];
export const spellCatalog: readonly SpellCatalogEntry[] = Object.freeze(_spellCatalog);

/**
 * Lookup a spell by id in the catalog.
 * Returns the catalog entry or undefined if not found.
 */
export function getSpell(spellId: string): SpellCatalogEntry | undefined {
  return spellCatalog.find((spell) => spell.id === spellId);
}
