/**
 * Equipment result types for the equip / unequip subsystem (SUF-7).
 *
 * `equipItem` and `unequipItem` return a tagged union: a success branch
 * `{ ok: true; value: Character }` or a rejection branch
 * `{ ok: false; error: EquipmentError }`. A success never carries `error`;
 * a rejection never carries `value`.
 */

import type { Character } from '../character/character';

/**
 * Closed union of the five equip / unequip rejection codes.
 */
export type EquipmentError =
  | 'unknown-item'
  | 'item-not-in-inventory'
  | 'slot-empty'
  | 'invalid-slot'
  | 'catalog-slot-mismatch';

/**
 * The two equipment operations, used to tag result envelopes in fixtures.
 */
export type EquipmentOperation = 'equipItem' | 'unequipItem';

/**
 * Tagged union result of `equipItem` and `unequipItem`.
 */
export type EquipmentResult = { ok: true; value: Character } | { ok: false; error: EquipmentError };
