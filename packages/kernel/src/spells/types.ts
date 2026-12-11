/**
 * Spell ID type for type safety
 */
export type SpellId = string;

/**
 * Spell catalog entry - immutable data for each spell
 */
export interface SpellCatalogEntry {
  id: SpellId;
  name: string;
  apCost: number;
  unlockLevel: number;
}

/**
 * Spell known by a character (projection from catalog)
 */
export interface KnownSpell {
  id: SpellId;
  name: string;
  apCost: number;
}
