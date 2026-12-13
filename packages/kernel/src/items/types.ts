/**
 * Item types for the equipment system (SUF-7).
 *
 * `ItemId` and `EquipmentSlot` are reused from the character module.
 * `StatId` and `Item` are defined here.
 */

import type { EquipmentSlot, ItemId } from '../character/character';

export type { EquipmentSlot, ItemId };

/**
 * Statistic identifier. Kept as a string so that `Record<StatId, number>`
 * accepts the sparse bonus maps stored on catalog entries: only the stats an
 * item actually modifies are present.
 */
export type StatId = string;

/**
 * Item catalog entry - immutable data for each item.
 */
export interface Item {
  readonly id: ItemId;
  readonly name: string;
  readonly slot: EquipmentSlot;
  readonly bonuses: Record<StatId, number>;
}

/**
 * Alias for `Item`, used when referring to a catalog entry.
 */
export type ItemCatalogEntry = Item;
