/**
 * World and Encounters module — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Pure TypeScript functions for overworld state management, mob group queries,
 * spawn candidate selection, respawn behavior, and engagement.
 */

export * from './types';
export * from './events/types';
export { selectSpawnCandidates } from './select-spawn-candidates';
export { isMobGroupAvailable } from './is-mob-group-available';
export { advanceOverworldTurn } from './advance-overworld-turn';
export { queryMobGroups } from './query-mob-groups';
export { engageMobGroup } from './engage-mob-group';
export { createOverworldState } from './create-overworld-state';
