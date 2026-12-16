import type { Character, CharacterResult } from '../character/character';
import { spellCatalog } from '../spells/catalog';

const STAT_POINTS_PER_LEVEL = 5;
const MAX_LEVEL = 10;
const MAX_SAFE_INTEGER = 2 ** 53 - 1;

/**
 * Calculates the XP threshold for reaching the given level.
 * Threshold = 100 × level
 */
function getThresholdForLevel(level: number): number {
  return 100 * level;
}

/**
 * Validates that the XP amount is a positive, finite, safe integer.
 *
 * Returns an error message if invalid, or null if valid.
 */
function validateXpAmount(xp: unknown): string | null {
  // Check if it's a number
  if (typeof xp !== 'number') {
    return 'XP amount must be a finite integer';
  }

  // Check for NaN or Infinity
  if (!isFinite(xp)) {
    return 'XP amount must be a finite integer';
  }

  // Check if it's an integer
  if (!Number.isInteger(xp)) {
    return 'XP amount must be an integer';
  }

  // Check if it's positive
  if (xp <= 0) {
    return 'XP amount must be positive';
  }

  // Check if it's a safe integer
  if (!Number.isSafeInteger(xp)) {
    return 'XP amount must be a safe integer';
  }

  return null;
}

/**
 * Awards XP to a character, handling level-ups, stat points, and spell unlocks.
 *
 * Returns `{ ok: true, value: updatedCharacter }` on success, or
 * `{ ok: false, error: string }` on rejection. Never throws.
 *
 * Rules:
 * - XP must be a positive, finite, safe integer
 * - Threshold for next level = 100 × current level
 * - Each level-up grants 5 stat points (added to availableStatPoints)
 * - Max level is 10; XP at level 10 accumulates but does not grant levels or stat points
 * - Experience can accumulate up to Number.MAX_SAFE_INTEGER
 * - Spell unlocks: when level rises, append spell ids for spells with unlockLevel in (preLevel, postLevel]
 * - All character fields except level, experience, availableStatPoints, and spells are preserved,
 *   including maxMp and currentMp (MP is not refilled on level-up)
 */
export function awardXp(character: Character, xp: unknown): CharacterResult {
  // Validate XP amount
  const validationError = validateXpAmount(xp);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const xpAmount = xp as number;

  // Check if adding XP would exceed safe integer limit
  if (character.experience > MAX_SAFE_INTEGER - xpAmount) {
    return { ok: false, error: 'Experience would exceed safe integer limit' };
  }

  const preLevel = character.level;
  let level = character.level;
  let experience = character.experience + xpAmount;
  let availableStatPoints = character.availableStatPoints;

  // Process level-ups while at or below max level
  while (level < MAX_LEVEL) {
    const threshold = getThresholdForLevel(level);

    if (experience >= threshold) {
      // Level up: subtract threshold from experience, increase level, grant stat points
      experience -= threshold;
      level += 1;
      availableStatPoints += STAT_POINTS_PER_LEVEL;
    } else {
      // Not enough XP for next level, stop processing
      break;
    }
  }

  // Calculate newly unlocked spells
  // Unlock rule: append ids for spells where preLevel < unlockLevel <= postLevel
  const unlockedSpells: string[] = [];
  if (level > preLevel) {
    // Collect spell ids to unlock
    const toUnlock = spellCatalog
      .filter((spell) => preLevel < spell.unlockLevel && spell.unlockLevel <= level)
      .map((spell: { id: string }) => spell.id);

    // Append only if not already present
    const existingSpells = new Set(character.spells);
    for (const spellId of toUnlock) {
      if (!existingSpells.has(spellId)) {
        unlockedSpells.push(spellId);
        existingSpells.add(spellId);
      }
    }
  }

  // Create updated character (immutable)
  const updatedCharacter: Character = {
    id: character.id,
    name: character.name,
    level,
    experience,
    availableStatPoints,
    attack: character.attack,
    defense: character.defense,
    speed: character.speed,
    vitality: character.vitality,
    maxHp: character.maxHp,
    currentHp: character.currentHp,
    maxMp: character.maxMp,
    currentMp: character.currentMp,
    spells: [...character.spells, ...unlockedSpells],
    equipment: character.equipment,
    inventory: character.inventory,
    // Preserve SUF-10 fields
    templateId: character.templateId,
    team: character.team,
    isPlayer: character.isPlayer,
    currentAp: character.currentAp,
    currentWp: character.currentWp,
    spellXp: character.spellXp,
    position: character.position,
  };

  return { ok: true, value: updatedCharacter };
}
