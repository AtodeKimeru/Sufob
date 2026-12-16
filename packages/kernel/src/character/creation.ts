/**
 * Character creation.
 *
 * Validates a proposed name and, on success, returns a fresh level-1 character
 * with deterministic base stats and the fixed id "char-0001". Never throws for
 * any string input.
 */

import type { Character, CharacterName, CharacterResult } from './character';

/**
 * Creates a new character from a proposed name.
 *
 * Validation order: trim → empty check → length > 50 → alphanumeric.
 *
 * Returns `{ ok: true, value: Character }` on success, or
 * `{ ok: false, error: string }` on rejection. Never throws.
 */
export function createCharacter(name: string): CharacterResult {
  const trimmed = name.trim();

  if (trimmed.length === 0) {
    return { ok: false, error: 'Name cannot be empty' };
  }

  if (trimmed.length > 50) {
    return { ok: false, error: 'Name must be 50 characters or less' };
  }

  if (!/^[A-Za-z0-9]+$/.test(trimmed)) {
    return { ok: false, error: 'Name can only contain letters and numbers' };
  }

  const character: Character = {
    id: 'char-0001',
    name: trimmed as CharacterName,
    level: 1,
    experience: 0,
    attack: 10,
    defense: 10,
    speed: 10,
    vitality: 10,
    maxHp: 10,
    currentHp: 10,
    maxMp: 3,
    currentMp: 3,
    availableStatPoints: 0,
    spells: ['spell-strike'],
    equipment: {},
    inventory: [],
    // SUF-10: Player character defaults
    templateId: undefined,
    team: 'A',
    isPlayer: true,
    currentAp: 6,
    currentWp: 4,
    spellXp: {},
    position: { x: 0, y: 0 },
  };

  return { ok: true, value: character };
}
