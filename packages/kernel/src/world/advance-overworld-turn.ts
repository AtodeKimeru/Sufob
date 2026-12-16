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
  const newRespawnTimers: Record<string, number> = { ...state.respawnTimers };
  const events: OverworldEvent[] = [];

  for (const [groupId, timer] of Object.entries(newRespawnTimers)) {
    if (timer === 0) continue; // already available, skip
    const newTimer = Math.max(0, timer - 1);
    newRespawnTimers[groupId] = newTimer;
    if (timer === 1 && newTimer === 0) {
      // Find the group in monsterGroups to emit OverworldStateChanged event
      const group = state.monsterGroups.find((g) => g.id === groupId);
      if (group) {
        events.push({
          type: 'OverworldStateChanged',
          mapId: state.currentMapId,
          groupId: group.id,
        });
      }
    }
  }

  const newState: OverworldState = {
    ...state,
    monsterGroups: state.monsterGroups, // preserved unchanged (same references)
    respawnTimers: Object.freeze(newRespawnTimers),
  };

  return {
    state: Object.freeze(newState),
    events: Object.freeze(events),
  };
}
