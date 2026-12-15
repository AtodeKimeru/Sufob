/**
 * Engage mob group — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Handles engagement of a mob group, returning combat setup data.
 */

import type { OverworldState } from './events/types';
import type { Character } from '../character/character';
import type { MapRegistry } from '../map/tiled';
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
  const groupIndex = state.mobGroups.findIndex((g) => g.groupId === groupId && g.mapId === mapId);
  if (groupIndex === -1) {
    return {
      result: { ok: false, error: 'mob-group-not-found' },
      state,
      events: [],
    };
  }

  const group = state.mobGroups[groupIndex];
  if (!group) {
    return {
      result: { ok: false, error: 'mob-group-not-found' },
      state,
      events: [],
    };
  }

  // 2. Check mob-group-unavailable
  if (!group.available) {
    return {
      result: { ok: false, error: 'mob-group-unavailable' },
      state,
      events: [],
    };
  }

  // 3. Check combat-map-not-found
  const combatMap = registry.get(group.anchor.groupId);
  if (!combatMap) {
    return {
      result: { ok: false, error: 'combat-map-not-found' },
      state,
      events: [],
    };
  }

  // 4. Check no-spawn-candidates
  const spawnCandidates = selectSpawnCandidates(combatMap, group.anchor);
  if (spawnCandidates.length === 0) {
    return {
      result: { ok: false, error: 'no-spawn-candidates' },
      state,
      events: [],
    };
  }

  // 5. Check player-defeated
  if (playerCharacter.currentHp <= 0) {
    return {
      result: { ok: false, error: 'player-defeated' },
      state,
      events: [],
    };
  }

  // Success: mark group as unavailable, return combat setup data
  const newMobGroups = state.mobGroups.map((g, i) =>
    i === groupIndex ? { ...g, available: false, respawnTimer: g.anchor.respawnTurns } : g
  );

  const newState: OverworldState = {
    ...state,
    mobGroups: Object.freeze(newMobGroups),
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
