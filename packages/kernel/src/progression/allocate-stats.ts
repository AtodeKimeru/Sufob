/**
 * Stat allocation for character progression (SUF-9).
 *
 * `allocateStatPoints` is a pure, deterministic kernel operation that spends
 * `character.availableStatPoints` on one of four base attributes:
 * `'vitality' | 'attack' | 'defense' | 'speed'`. The conversion rate is
 * strictly 1 point for +1 attribute value.
 *
 * All characters are immutable values: this function never mutates its input
 * and never throws. It returns a tagged result envelope.
 */

import type { Character } from '../character/character';

/**
 * Closed union of the four allocatable base stats.
 */
export type AllocatableStat = 'vitality' | 'attack' | 'defense' | 'speed';

/**
 * Closed union of the three stat-allocation rejection codes, evaluated in
 * strict order: stat validity -> points amount validity -> point balance.
 */
export type StatAllocationError =
  'invalid-stat-name' | 'invalid-stat-points-amount' | 'insufficient-stat-points';

/**
 * Tagged union result of `allocateStatPoints`.
 */
export type StatAllocationResult =
  { ok: true; value: Character } | { ok: false; error: StatAllocationError };

const ALLOCATABLE_STATS: ReadonlySet<AllocatableStat> = new Set([
  'vitality',
  'attack',
  'defense',
  'speed',
]);

/**
 * Validates that `points` is a safe integer greater than zero.
 *
 * Returns `null` when valid, or the rejection code when invalid.
 */
function validatePointsAmount(points: unknown): StatAllocationError | null {
  if (typeof points !== 'number') {
    return 'invalid-stat-points-amount';
  }
  if (!Number.isSafeInteger(points) || points <= 0) {
    return 'invalid-stat-points-amount';
  }
  return null;
}

/**
 * Allocates `points` stat points to `stat` on `character`.
 *
 * - 1 point = +1 attribute value (strict 1:1 conversion).
 * - Allocating to `'vitality'` increases `vitality` by `points` and `maxHp`
 *   by `points`. `currentHp` is preserved (clamped to `[0, maxHp]`).
 * - `availableStatPoints` is decremented by `points`.
 * - All other character fields are preserved unchanged.
 * - The input `character` is never mutated; a new instance is returned.
 * - Never throws.
 */
export function allocateStatPoints(
  character: Character,
  stat: unknown,
  points: unknown
): StatAllocationResult {
  // Check 1: stat name validity
  if (typeof stat !== 'string' || !ALLOCATABLE_STATS.has(stat as AllocatableStat)) {
    return { ok: false, error: 'invalid-stat-name' };
  }

  // Check 2: points amount validity
  const pointsError = validatePointsAmount(points);
  if (pointsError !== null) {
    return { ok: false, error: pointsError };
  }

  const pointsAmount = points as number;

  // Check 3: point balance
  if (pointsAmount > character.availableStatPoints) {
    return { ok: false, error: 'insufficient-stat-points' };
  }

  const statValue =
    stat === 'vitality'
      ? character.vitality + pointsAmount
      : stat === 'attack'
        ? character.attack + pointsAmount
        : stat === 'defense'
          ? character.defense + pointsAmount
          : character.speed + pointsAmount;

  const maxHp = stat === 'vitality' ? character.maxHp + pointsAmount : character.maxHp;
  const currentHp =
    stat === 'vitality' ? Math.min(character.currentHp, maxHp) : character.currentHp;

  // Build the immutable updated character (all fields are readonly on Character)
  const updatedCharacter: Character = {
    id: character.id,
    name: character.name,
    level: character.level,
    experience: character.experience,
    availableStatPoints: character.availableStatPoints - pointsAmount,
    attack: stat === 'attack' ? statValue : character.attack,
    defense: stat === 'defense' ? statValue : character.defense,
    speed: stat === 'speed' ? statValue : character.speed,
    vitality: stat === 'vitality' ? statValue : character.vitality,
    maxHp,
    currentHp,
    maxMp: character.maxMp,
    currentMp: character.currentMp,
    spells: character.spells,
    equipment: character.equipment,
    inventory: character.inventory,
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
