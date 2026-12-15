/**
 * Mob group availability query — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Checks if a mob group is available for engagement.
 */

import type { OverworldState } from './events/types';

/**
 * Returns true if the mob group is available (not engaged/respawning).
 * A mob group is available if its state has available: true.
 */
export function isMobGroupAvailable(state: OverworldState, groupId: string): boolean {
  const group = state.mobGroups.find((g) => g.groupId === groupId);
  return group?.available ?? false;
}
