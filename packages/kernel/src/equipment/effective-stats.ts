/**
 * Effective stat projection for the equip subsystem (SUF-7).
 *
 * `getEffectiveStats` returns exactly seven keys: `attack`, `defense`,
 * `speed`, `maxHp`, `maxMp`, `currentHp`, `currentMp`. Base fields plus the
 * bonuses of every equipped catalog item, summed in slot order
 * `weapon`, `armor`, `accessory` and, within one item, key order
 * `attack`, `defense`, `speed`, `maxHp`, `maxMp`. Integer addition only.
 *
 * After the totals are computed, `currentHp` is clamped to `min(currentHp,
 * effective maxHp)` and `currentMp` to `min(currentMp, effective maxMp)` -
 * each clamp applied only when the current value is above its maximum. The
 * clamp is a query-only projection: the stored character is never mutated.
 */

import type { Character, EquipmentSlot } from '../character/character';
import { getItem } from '../items/catalog';
import type { StatId } from '../items/types';

const SLOT_ORDER: readonly EquipmentSlot[] = ['weapon', 'armor', 'accessory'];

const BONUS_KEY_ORDER: readonly StatId[] = ['attack', 'defense', 'speed', 'maxHp', 'maxMp'];

export type EffectiveStats = Readonly<{
  attack: number;
  defense: number;
  speed: number;
  maxHp: number;
  maxMp: number;
  currentHp: number;
  currentMp: number;
}>;

const EMPTY_STATS: EffectiveStats = {
  attack: 0,
  defense: 0,
  speed: 0,
  maxHp: 0,
  maxMp: 0,
  currentHp: 0,
  currentMp: 0,
};

function sumBonuses(bonuses: Record<StatId, number>): EffectiveStats {
  const total = { ...EMPTY_STATS };
  for (const key of BONUS_KEY_ORDER) {
    const value = bonuses[key];
    if (value !== undefined) {
      total[key as keyof EffectiveStats] += value;
    }
  }
  return total as EffectiveStats;
}

export function getEffectiveStats(character: Character): EffectiveStats {
  let total = { ...EMPTY_STATS };

  // Sum equipped bonuses in slot order, unknown slots contribute nothing.
  for (const slot of SLOT_ORDER) {
    const itemId = character.equipment[slot];
    if (itemId === undefined) {
      continue;
    }
    const item = getItem(itemId);
    if (item === undefined) {
      continue;
    }
    const bonuses = sumBonuses(item.bonuses);
    total = {
      attack: total.attack + bonuses.attack,
      defense: total.defense + bonuses.defense,
      speed: total.speed + bonuses.speed,
      maxHp: total.maxHp + bonuses.maxHp,
      maxMp: total.maxMp + bonuses.maxMp,
      currentHp: total.currentHp + bonuses.currentHp,
      currentMp: total.currentMp + bonuses.currentMp,
    };
  }

  // Apply base fields.
  const base: EffectiveStats = {
    attack: character.attack,
    defense: character.defense,
    speed: character.speed,
    maxHp: character.maxHp,
    maxMp: character.maxMp,
    currentHp: character.currentHp,
    currentMp: character.currentMp,
  };

  total = {
    attack: base.attack + total.attack,
    defense: base.defense + total.defense,
    speed: base.speed + total.speed,
    maxHp: base.maxHp + total.maxHp,
    maxMp: base.maxMp + total.maxMp,
    currentHp: base.currentHp + total.currentHp,
    currentMp: base.currentMp + total.currentMp,
  };

  // Clamp currentHp / currentMp to their effective maximums (only above).
  total.currentHp = Math.min(total.currentHp, total.maxHp);
  total.currentMp = Math.min(total.currentMp, total.maxMp);

  return total as EffectiveStats;
}
