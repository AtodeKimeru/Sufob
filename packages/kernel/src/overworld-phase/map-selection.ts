/**
 * Deterministic combat map selection for the overworld phase.
 *
 * Selection algorithm:
 * 1. Find all maps in registry with mapClass === 'combat' whose mapId starts with currentMapId (prefix match)
 * 2. If multiple matches, pick the one with the lowest mapId in UTF-16 code unit order (lexicographic)
 * 3. If no prefix match, fall back to the first combat map in registry order
 * 4. If no combat maps exist, return null
 */

import type { MapRules } from '../map/types';
import type { MapRegistry } from './types';

/**
 * Selects a combat map for the given overworld map ID.
 *
 * @param currentMapId - The current overworld map ID (e.g., "forest")
 * @param registry - The map registry containing all available maps
 * @returns The selected combat MapRules, or null if no combat maps exist
 */
export function selectCombatMap(currentMapId: string, registry: MapRegistry): MapRules | null {
  const combatMaps = registry.maps.filter((m) => m.mapClass === 'combat');

  if (combatMaps.length === 0) {
    return null;
  }

  // Step 1: Prefix match - find combat maps whose mapId starts with currentMapId
  const prefixMatches = combatMaps.filter((m) => m.mapId.startsWith(currentMapId));

  if (prefixMatches.length > 0) {
    // Step 2: Among prefix matches, pick the lowest mapId (UTF-16 code unit order)
    // prefixMatches.length > 0 guarantees at least one element
    let min: MapRules = prefixMatches[0]!;
    for (let i = 1; i < prefixMatches.length; i++) {
      const current = prefixMatches[i]!;
      if (current.mapId < min.mapId) {
        min = current;
      }
    }
    return min;
  }

  // Step 3: Fallback to first combat map in registry order
  // combatMaps.length > 0 is guaranteed by the check above
  return combatMaps[0]!;
}
