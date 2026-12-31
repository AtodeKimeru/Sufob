export { floorDivide } from './floor-divide';
export type { FloorDivisionResult } from './floor-divide';
export { createCharacter } from './character/creation';
export { awardXp } from './progression/progression';
export { allocateStatPoints } from './progression/allocate-stats';
export type {
  AllocatableStat,
  StatAllocationError,
  StatAllocationResult,
} from './progression/allocate-stats';
export type { CharacterResult } from './character/character';
export type { CharacterName } from './character/character';
export type { Character } from './character/character';
export type { SpellId } from './character/character';
export type { ItemId, EquipmentSlot } from './character/character';

// Items (SUF-7)
export { ITEM_CATALOG, itemCatalog, getItem } from './items/catalog';
export type { StatId, Item, ItemCatalogEntry } from './items/types';

// Equipment (SUF-7)
export { equipItem } from './equipment/equip';
export { unequipItem } from './equipment/unequip';
export { getEffectiveStats } from './equipment/effective-stats';
export type { EquipmentResult, EquipmentError, EquipmentOperation } from './equipment/types';
export type { EffectiveStats } from './equipment/effective-stats';

// Spells (SUF-12)
export { spellCatalog, getSpell } from './spells/catalog';
export type { SpellCatalogEntry, KnownSpell } from './spells/types';
export { listKnownSpells } from './spells/query';

// Grid primitives — ADR-002 §2.5 F2
export type { Cell, GridBounds } from './grid';
export { cellInBounds, cellIndex, neighbors, astar, reachable } from './grid';
export type { GridRules, PathResult, ReachableResult } from './grid';
export type { CornerPolicy, LoSResult } from './grid';
export { hasLineOfSight, hasLoSTrace } from './grid';

// Movement (SUF-6)
export { computeMovementRange, spendMpToMove } from './movement/movement';
export type { MovementRangeResult, MoveResult, ReachableCell } from './movement/movement';
export type { Exit, MapClass, MapRules } from './map/types';
// Map parser and registry (SUF-48 / ADR-002 F4)
export { parseTiledMap, createMapRegistry } from './map';
export {
  combatantAt,
  combatantsOnBoard,
  createCombatBoard,
  placeCombatant,
  isCellBlocked,
} from './grid/board';
export type {
  BoardCreationError,
  CombatantOnBoard,
  CombatBoard,
  CombatBoardResult,
  PlacementError,
  PlacementResult,
} from './grid/board';

// Combat (SUF-33, SUF-52)
export {
  startCombat,
  endTurn,
  getActiveCombatant,
  castSpell,
  evaluateCombat,
  runEnemyTurn,
  spendMpToMoveInCombat,
} from './combat';
export { BASE_AP, BASE_MP } from './combat';
export type {
  Combatant,
  CombatState,
  CombatantPlacement,
  StartCombatInput,
  StartCombatError,
  StartCombatResult,
  EndTurnError,
  EndTurnResult,
  GetActiveCombatantError,
  GetActiveCombatantResult,
  SpellCastError,
  SpellCastResult,
  CombatOutcome,
  CombatEvent,
  EnemyTurnError,
  EnemyTurnResult,
  SpendMpToMoveInCombatResult,
} from './combat';

// Monsters (SUF-10)
export { getMonsterTemplate, createMonsterCharacter, monsterTemplates } from './monsters';
export type { MonsterTemplate, BaseStats } from './monsters';

// Overworld Phase (SUF-14)
export {
  selectCombatMap,
  selectPlayerSpawn,
  selectEnemySpawns,
  engageMonster,
} from './overworld-phase';
export type {
  OverworldState,
  MonsterGroup,
  EngageMonster,
  MapRegistry,
  EngageMonsterError,
  EngageMonsterResult,
} from './overworld-phase';
