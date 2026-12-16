/**
 * Engage mob group — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Handles engagement of a mob group, returning combat setup data.
 */

import type { OverworldState } from './events/types';
import type { Character } from '../character/character';
import type { MapRegistry } from '../map/tiled';
import type { MapRules } from '../map/types';
import type { EngageResultEnvelope } from './events/types';
import { selectSpawnCandidates } from './select-spawn-candidates';
import type { OverworldEvent } from './events/types';

/**
 * Engages a mob group, returning combat setup data on success.
 * Error precedence: "mob-group-not-found", "mob-group-unavailable", "combat-map-not-found", "no-spawn-candidates", "player-defeated".
 * On success, marks the mob group as unavailable in the returned state and emits a MobGroupEngaged event.
 */
export function engageMobGroup(
  state: OverworldState,
  mapId: string,
  groupId: string,
  playerCharacter: Character,
  registry: MapRegistry
): {
  readonly result: EngageResultEnvelope;
  readonly state: OverworldState;
  readonly events: readonly OverworldEvent[];
} {
  // Error precedence: not-found → unavailable → combat-map → spawns → player

  // 1. Check mob-group-not-found
  const groupIndex = state.monsterGroups.findIndex((g) => g.id === groupId);
  if (groupIndex === -1) {
    return { result: { ok: false, error: 'mob-group-not-found' }, state, events: [] };
  }

  const group = state.monsterGroups[groupIndex];
  if (!group) {
    return { result: { ok: false, error: 'mob-group-not-found' }, state, events: [] };
  }

  // 2. Check mob-group-unavailable
  const timer = state.respawnTimers[group.id] ?? 0;
  if (timer !== 0) {
    return { result: { ok: false, error: 'mob-group-unavailable' }, state, events: [] };
  }

  // 3. Look up the overworld anchor (for respawnTurns) and resolve the combat map
  // as the first registered map whose mapClass is 'combat'. MobGroupAnchor.groupId
  // is the group name, never a map id.
  const overworldMap = registry.get(mapId);
  const anchor = overworldMap?.mobGroupAnchors.find((a) => a.groupId === groupId);

  const combatMap = registry
    .list()
    .map((id) => registry.get(id))
    .find((m): m is MapRules => m !== undefined && m.mapClass === 'combat');
  if (!combatMap) {
    return { result: { ok: false, error: 'combat-map-not-found' }, state, events: [] };
  }

  // 4. Check no-spawn-candidates (pass enemyCount instead of anchor)
  const spawnCandidates = selectSpawnCandidates(combatMap, group.enemies.length);
  if (spawnCandidates.length === 0) {
    return { result: { ok: false, error: 'no-spawn-candidates' }, state, events: [] };
  }

  // 5. Check player-defeated
  if (playerCharacter.currentHp <= 0) {
    return { result: { ok: false, error: 'player-defeated' }, state, events: [] };
  }

  // Success: set respawn timer to anchor.respawnTurns, mark group unavailable
  const respawnTurns = anchor?.respawnTurns ?? 0;
  const newRespawnTimers = { ...state.respawnTimers, [group.id]: respawnTurns };

  const newState: OverworldState = {
    ...state,
    respawnTimers: Object.freeze(newRespawnTimers),
  };

  const playerStartCell = combatMap.teamASpawns[0] ?? { x: 0, y: 0 };

  const event: OverworldEvent = {
    type: 'MobGroupEngaged',
    mapId,
    groupId,
    combatMapId: combatMap.mapId,
    playerCharacterId: playerCharacter.id,
    spawnCandidates,
  };

  return {
    result: {
      ok: true,
      value: {
        combatMapId: combatMap.mapId,
        spawnCandidates,
        playerStartCell,
      },
    },
    state: Object.freeze(newState),
    events: Object.freeze([event]),
  };
}
