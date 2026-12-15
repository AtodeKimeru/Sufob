/**
 * Create initial overworld state — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Creates an initial OverworldState from a map registry, start map, and start cell.
 */

import type { MapRegistry } from '../map/tiled';
import type { Cell } from '../grid/cell';
import type { OverworldState } from './events/types';

/**
 * Creates an initial OverworldState from the map registry, starting map, and starting cell.
 * Initializes all mob groups from the start map's anchors as available (respawnTimer: 0).
 */
export function createOverworldState(
  mapRegistry: MapRegistry,
  startMapId: string,
  startCell: Cell
): OverworldState {
  const startMapRules = mapRegistry.get(startMapId);
  if (!startMapRules) {
    throw new Error(`Start map ${startMapId} not found in registry`);
  }

  const mobGroups = startMapRules.mobGroupAnchors.map((anchor) => ({
    groupId: anchor.groupId,
    mapId: startMapId,
    anchor,
    available: true,
    respawnTimer: 0,
  }));

  return Object.freeze({
    currentMapId: startMapId,
    playerPosition: startCell,
    mobGroups: Object.freeze(mobGroups),
    currentMapRules: startMapRules,
  });
}
