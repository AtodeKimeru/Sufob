/**
 * Query mob groups — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Returns a sorted list of mob group views for a given map.
 */

import type { OverworldState } from './events/types';
import type { MobGroupView } from './events/types';

/**
 * Returns all mob groups on the specified map as MobGroupView objects.
 * Only anchors on the specified mapId are returned, sorted by (cell.y, cell.x).
 * Available groups show respawnTurnsRemaining: null; unavailable show the remaining integer turns.
 */
export function queryMobGroups(
  overworldState: OverworldState,
  mapId: string
): readonly MobGroupView[] {
  const groups = overworldState.mobGroups
    .filter((g) => g.mapId === mapId)
    .sort((a, b) => a.anchor.cell.y - b.anchor.cell.y || a.anchor.cell.x - b.anchor.cell.x)
    .map((g) => ({
      groupId: g.groupId,
      cell: g.anchor.cell,
      available: g.available,
      respawnTurnsRemaining: g.available ? null : g.respawnTimer,
      monsterTemplateIds: g.anchor.monsterTemplateIds,
    }));

  return Object.freeze(groups);
}
