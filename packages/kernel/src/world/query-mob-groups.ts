/**
 * Query mob groups — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Returns a sorted list of mob group views for a given map.
 */

import type { OverworldState } from './events/types';
import type { MobGroupView } from './events/types';

export function queryMobGroups(
  overworldState: OverworldState,
  mapId: string
): readonly MobGroupView[] {
  if (mapId !== overworldState.currentMapId) {
    return [];
  }

  const groups = overworldState.monsterGroups
    .map((g) => {
      const timer = overworldState.respawnTimers[g.id] ?? 0;
      return {
        groupId: g.id,
        cell: g.cell,
        available: timer === 0,
        respawnTurnsRemaining: timer === 0 ? null : timer,
        monsterTemplateIds: g.enemies.map((e) => e.templateId ?? ''),
      };
    })
    .sort((a, b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x);

  return Object.freeze(groups);
}
