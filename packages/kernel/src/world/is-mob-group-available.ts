/**
 * Mob group availability query — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Checks if a mob group is available for engagement.
 */

import type { OverworldState } from './events/types';

/**
 * Returns true if the mob group is available (not engaged/respawning).
 * A mob group is available if its respawn timer is 0.
 * If groupId is not in respawnTimers, undefined === 0 is false (correct: unknown group is not available).
 */
export function isMobGroupAvailable(state: OverworldState, groupId: string): boolean {
  const timer = state.respawnTimers[groupId];
  return timer === 0;
}
