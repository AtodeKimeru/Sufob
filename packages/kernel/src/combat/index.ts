export { startCombat } from './start-combat';
export { endTurn } from './end-turn';
export { getActiveCombatant } from './get-active-combatant';
export { castSpell } from './cast-spell';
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
} from './types';
export { BASE_AP, BASE_MP } from './types';
