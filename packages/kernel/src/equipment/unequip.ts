/**
 * Unequip command handler (SUF-7).
 *
 * Pure, deterministic, never throws. Validation order is fixed:
 * `invalid-slot` → `slot-empty`. On success the requested slot key is removed
 * from `equipment` and the previously equipped id is appended to the end of
 * `inventory`. The item catalog is never consulted, so an equipped id absent
 * from the catalog still returns to the inventory.
 */

import type { Character, EquipmentSlot, ItemId } from '../character/character';
import type { EquipmentResult } from './types';

const VALID_SLOTS: readonly EquipmentSlot[] = ['weapon', 'armor', 'accessory'];

function isValidSlot(slot: unknown): slot is EquipmentSlot {
  return typeof slot === 'string' && (VALID_SLOTS as readonly string[]).includes(slot);
}

export function unequipItem(character: Character, slot: unknown): EquipmentResult {
  // 1. invalid-slot (empty string and non-string slot values included)
  if (!isValidSlot(slot)) {
    return { ok: false, error: 'invalid-slot' };
  }

  // 2. slot-empty
  const equipped = character.equipment[slot];
  if (equipped === undefined) {
    return { ok: false, error: 'slot-empty' };
  }

  // Operation succeeds: clear the slot and append the id to the end of inventory.
  const newEquipment = { ...character.equipment };
  delete newEquipment[slot];

  const finalInventory = [...character.inventory, equipped as ItemId];

  return {
    ok: true,
    value: {
      ...character,
      equipment: newEquipment,
      inventory: finalInventory,
    },
  };
}
