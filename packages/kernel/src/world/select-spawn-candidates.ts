/**
 * Spawn candidate selection — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Selects spawn candidates for a mob group from the target combat map's teamASpawns.
 */

import type { Cell } from '../grid/cell';
import type { MapRules } from '../map/types';

/**
 * Selects spawn candidates for a mob group from the target combat map.
 * Returns the combat map's teamASpawns, filtered to free cells (no collision, in bounds),
 * sorted by (y, x) ascending.
 * The number of candidates returned equals enemyCount, clamped to available free cells.
 * If the combat map has no spawns, returns an empty array.
 */
export function selectSpawnCandidates(combatMap: MapRules, enemyCount: number): readonly Cell[] {
  // Get teamASpawns from the combat map
  const spawnCandidates = combatMap.teamASpawns;
  if (spawnCandidates.length === 0) {
    return [];
  }

  // Filter to free cells (no collision, in bounds)
  const freeCandidates = spawnCandidates.filter((cell) => {
    // Check bounds
    if (cell.x < 0 || cell.x >= combatMap.width || cell.y < 0 || cell.y >= combatMap.height) {
      return false;
    }
    // Check collision
    const index = cell.y * combatMap.width + cell.x;
    if (combatMap.collision[index] === 1) {
      return false;
    }
    return true;
  });

  // Sort by (y, x) ascending
  freeCandidates.sort((a, b) => a.y - b.y || a.x - b.x);

  // Clamp to enemyCount
  const count = Math.min(freeCandidates.length, enemyCount);
  return Object.freeze(freeCandidates.slice(0, count));
}
