/**
 * Equip command handler (SUF-7).
 *
 * Pure, deterministic, never throws. Validation order is fixed:
 * `unknown-item` → `invalid-slot` → `catalog-slot-mismatch` →
 * `item-not-in-inventory`. On success the requested slot is mapped to the
 * item id, the id is removed from `inventory`, and a displaced id (when the
 * slot was occupied) is appended to the end of `inventory`.
 */

import type { Character, EquipmentSlot, ItemId } from '../character/character';
import { getItem } from '../items/catalog';
import type { EquipmentResult } from './types';

const VALID_SLOTS: readonly EquipmentSlot[] = ['weapon', 'armor', 'accessory'];

function isValidSlot(slot: unknown): slot is EquipmentSlot {
  return typeof slot === 'string' && (VALID_SLOTS as readonly string[]).includes(slot);
}

export function equipItem(character: Character, itemId: unknown, slot: unknown): EquipmentResult {
  // 1. unknown-item (a non-string id can never resolve to a catalog entry)
  const item = typeof itemId === 'string' ? getItem(itemId) : undefined;
  if (item === undefined) {
    return { ok: false, error: 'unknown-item' };
  }

  // 2. invalid-slot (empty string and non-string slot values included)
  if (!isValidSlot(slot)) {
    return { ok: false, error: 'invalid-slot' };
  }

  // 3. catalog-slot-mismatch
  if (item.slot !== slot) {
    return { ok: false, error: 'catalog-slot-mismatch' };
  }

  // 4. item-not-in-inventory
  const itemIdStr = itemId as ItemId;
  if (!character.inventory.includes(itemIdStr)) {
    return { ok: false, error: 'item-not-in-inventory' };
  }

  // Operation succeeds: build new character without mutating the input.
  const displaced = character.equipment[slot];

  const remainingInventory = character.inventory.filter((id) => id !== itemIdStr);
  const finalInventory =
    displaced === undefined ? remainingInventory : [...remainingInventory, displaced];

  const newEquipment = { ...character.equipment, [slot]: itemIdStr };

  return {
    ok: true,
    value: {
      ...character,
      equipment: newEquipment,
      inventory: finalInventory,
    },
  };
}
