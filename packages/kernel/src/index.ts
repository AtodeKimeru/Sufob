export { floorDivide } from './floor-divide';
export type { FloorDivisionResult } from './floor-divide';
export { createCharacter } from './character/creation';
export { awardXp } from './progression/progression';
export type { CharacterResult } from './character/character';
export type { CharacterName } from './character/character';
export type { Character } from './character/character';
export type { SpellId } from './character/character';

// Grid primitives — ADR-002 §2.5 F2
export { Cell, GridBounds, cellInBounds, cellIndex, neighbors, astar, reachable } from './grid';
export type { GridRules, PathResult, ReachableResult } from './grid';
