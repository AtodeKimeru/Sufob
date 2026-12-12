/**
 * Static immutable item catalog (SUF-7).
 *
 * Entries are derived from {@link ITEM_CATALOG} and ordered by slot
 * (weapon, armor, accessory) then by id as a tie-break, matching
 * `fixtures/progression/item-catalog.json`.
 *
 * Catalog order: weapon slot first (item-staff, item-sword), then armor
 * (item-vest), then accessory (item-ring).
 */

import type { Item, ItemCatalogEntry, StatId } from './types';

const weapon = 'weapon' as const;
const armor = 'armor' as const;
const accessory = 'accessory' as const;

/**
 * Frozen record of item catalog entries keyed by item id.
 */
export const ITEM_CATALOG: Readonly<Record<string, Item>> = Object.freeze({
  'item-staff': Object.freeze({
    id: 'item-staff',
    name: 'Oak Staff',
    slot: weapon,
    bonuses: Object.freeze({ attack: 2, speed: 1 } as Record<StatId, number>),
  }),
  'item-sword': Object.freeze({
    id: 'item-sword',
    name: 'Short Sword',
    slot: weapon,
    bonuses: Object.freeze({ attack: 4 } as Record<StatId, number>),
  }),
  'item-vest': Object.freeze({
    id: 'item-vest',
    name: 'Padded Vest',
    slot: armor,
    bonuses: Object.freeze({ defense: 3, maxHp: 5 } as Record<StatId, number>),
  }),
  'item-ring': Object.freeze({
    id: 'item-ring',
    name: 'Copper Ring',
    slot: accessory,
    bonuses: Object.freeze({ maxMp: 2, speed: 1 } as Record<StatId, number>),
  }),
});

const SLOT_ORDER: Record<string, number> = { weapon: 0, armor: 1, accessory: 2 };

/**
 * Catalog entries as a frozen array, ordered by slot then id.
 */
export const itemCatalog: readonly ItemCatalogEntry[] = Object.freeze(
  Object.values(ITEM_CATALOG)
    .slice()
    .sort((a, b) => {
      const sa = SLOT_ORDER[a.slot] ?? Infinity;
      const sb = SLOT_ORDER[b.slot] ?? Infinity;
      if (sa !== sb) {
        return sa - sb;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
);

/**
 * Lookup an item by id in the catalog.
 * Returns the catalog entry or undefined if not found.
 */
export function getItem(itemId: string): Item | undefined {
  return ITEM_CATALOG[itemId];
}
