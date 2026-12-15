/**
 * Overworld turn advancement — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Advances the overworld state by one turn, decrementing respawn timers.
 */

import type { OverworldState } from './events/types';
import type { OverworldEvent } from './events/types';

/**
 * Advances the overworld state by one turn.
 * Decrements all active respawn timers by 1 (minimum 0).
 * When a timer reaches 0, the mob group becomes available.
 * Returns a new OverworldState and an array of OverworldStateChanged events
 * for each mob group that became available this turn.
 * The function is pure and never mutates the input state.
 */
export function advanceOverworldTurn(state: OverworldState): {
  readonly state: OverworldState;
  readonly events: readonly OverworldEvent[];
} {
  const newMobGroups = state.mobGroups.map((group) => {
    if (group.available) {
      return group;
    }
    const newTimer = Math.max(0, group.respawnTimer - 1);
    const newlyAvailable = group.respawnTimer === 1 && newTimer === 0;
    return {
      ...group,
      available: newlyAvailable,
      respawnTimer: newTimer,
    };
  });

  // Collect events for groups that became available
  const events: OverworldEvent[] = [];
  state.mobGroups.forEach((group) => {
    if (!group.available && group.respawnTimer === 1) {
      // This group's timer will reach 0
      events.push({
        type: 'OverworldStateChanged',
        mapId: state.currentMapId,
        groupId: group.groupId,
      });
    }
  });

  const newState: OverworldState = {
    ...state,
    mobGroups: Object.freeze(newMobGroups),
  };

  return {
    state: Object.freeze(newState),
    events: Object.freeze(events),
  };
}
