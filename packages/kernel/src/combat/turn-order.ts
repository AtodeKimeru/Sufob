/**
 * Turn order builder with UTF-16 code-unit comparator.
 *
 * This module is internal to the combat package and NOT exported from the barrel.
 * Enemy IDs are sorted using explicit UTF-16 code-unit comparison:
 * - a < b → -1, a > b → 1, otherwise 0
 * - localeCompare, Intl.Collator and numeric-aware comparison are forbidden.
 */

type Comparator = (a: string, b: string) => number;

/**
 * Compares two strings by UTF-16 code units.
 * Returns -1 if a < b, 1 if a > b, 0 if equal.
 * This is a lexicographic comparison using charCodeAt, not locale-aware.
 */
function compareCodeUnits(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const codeA = a.charCodeAt(i);
    const codeB = b.charCodeAt(i);
    if (codeA < codeB) {
      return -1;
    }
    if (codeA > codeB) {
      return 1;
    }
  }
  if (a.length < b.length) {
    return -1;
  }
  if (a.length > b.length) {
    return 1;
  }
  return 0;
}

/**
 * Builds the turn order: player id first, then enemy ids sorted by code-unit order.
 */
export function buildTurnOrder(playerId: string, enemyIds: readonly string[]): readonly string[] {
  const sortedEnemies = [...enemyIds].sort(compareCodeUnits);
  return [playerId, ...sortedEnemies] as const;
}

// Export comparator for testing (still internal to combat package)
export const turnOrderComparator: Comparator = compareCodeUnits;
