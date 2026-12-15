/**
 * Deterministic spawn cell selection for the overworld phase.
 *
 * Player (team A): first free cell from teamASpawns in (y, x) order, skipping collision-blocked cells
 * Enemies (team B): cells from teamBSpawns assigned in ascending enemy id order, skipping collision-blocked cells
 */

import type { Cell } from '../grid/cell';
import type { Combatant } from '../combat/types';

/**
 * Finds the first free spawn cell for the player from teamASpawns.
 * Cells are checked in (y, x) order (row-major).
 * Skips cells that are collision-blocked (collision[index] === 1).
 *
 * @param spawns - Available team A spawn cells
 * @param occupied - Set of already occupied cell indices (row * width + col)
 * @param width - Map width for index calculation
 * @param collision - Collision array (Uint8Array), where 1 = blocked
 * @returns The selected spawn cell, or null if none available
 */
export function selectPlayerSpawn(
  spawns: readonly Cell[],
  occupied: Set<number>,
  width: number,
  collision: Uint8Array
): Cell | null {
  // Sort spawns by (y, x) order - they should already be in this order from Tiled,
  // but we enforce it for determinism
  const sortedSpawns = [...spawns].sort((a, b) => {
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  for (const cell of sortedSpawns) {
    const index = cell.y * width + cell.x;
    if (!occupied.has(index) && collision[index] !== 1) {
      return cell;
    }
  }
  return null;
}

/**
 * Selects spawn cells for enemies from teamBSpawns in ascending enemy id order.
 * Skips cells that are collision-blocked (collision[index] === 1).
 *
 * @param enemies - Enemy combatants sorted by id (ascending)
 * @param spawns - Available team B spawn cells
 * @param occupied - Set of already occupied cell indices
 * @param width - Map width for index calculation
 * @param collision - Collision array (Uint8Array), where 1 = blocked
 * @returns Array of (enemyId, cell) pairs, or null if not enough spawns
 */
export function selectEnemySpawns(
  enemies: readonly Combatant[],
  spawns: readonly Cell[],
  occupied: Set<number>,
  width: number,
  collision: Uint8Array
): Array<{ enemyId: string; cell: Cell }> | null {
  // Enemies are already sorted by id from the caller
  // Sort spawns by (y, x) order for determinism
  const sortedSpawns = [...spawns].sort((a, b) => {
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  const results: Array<{ enemyId: string; cell: Cell }> = [];
  let spawnIndex = 0;

  for (const enemy of enemies) {
    // Find next free spawn
    let found = false;
    while (spawnIndex < sortedSpawns.length) {
      const cell = sortedSpawns[spawnIndex]!;
      const index = cell.y * width + cell.x;
      if (!occupied.has(index) && collision[index] !== 1) {
        occupied.add(index);
        results.push({ enemyId: enemy.id, cell });
        spawnIndex++;
        found = true;
        break;
      }
      spawnIndex++;
    }

    if (!found) {
      // Ran out of spawns before placing this enemy
      return null;
    }
  }

  return results;
}
