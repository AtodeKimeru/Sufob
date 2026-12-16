/**
 * Grid module barrel exports — ADR-002 §2.5 F2
 */

export type { Cell, GridBounds } from './cell';
export { cellInBounds, cellIndex, neighbors } from './cell';
export type { GridRules } from './astar';
export { astar, type PathResult } from './astar';
export { reachable, type ReachableResult } from './reachable';
export type { CornerPolicy, LoSResult } from './los';
export { hasLineOfSight, hasLoSTrace } from './los';
export type { CombatBoard, BoardCreationError, PlacementError, CombatantOnBoard } from './board';
export {
  createCombatBoard,
  placeCombatant,
  combatantAt,
  combatantsOnBoard,
  isCellBlocked,
  moveCombatant,
} from './board';
