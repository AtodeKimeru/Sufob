import type { Character } from '../character/character';
import type { Cell } from '../grid/cell';
import type { CombatBoard } from '../grid/board';
import type { MapRules } from '../map/types';

export const BASE_AP = 6;
export const BASE_MP = 3;

export type Combatant = {
  readonly id: string;
  readonly character: Character;
  readonly currentAp: number;
  readonly currentMp: number;
};

export type CombatState = {
  readonly playerId: string;
  readonly combatants: readonly Combatant[];
  readonly turnOrder: readonly string[];
  readonly activeIndex: number;
  readonly round: number;
  readonly board: CombatBoard;
};

export type CombatantPlacement = {
  readonly character: Character;
  readonly cell: Cell;
};

export type StartCombatInput = {
  readonly mapRules: MapRules;
  readonly player: CombatantPlacement;
  readonly enemies: readonly CombatantPlacement[];
};

export type StartCombatError =
  | 'no-enemies'
  | 'invalid-combatant-id'
  | 'duplicate-combatant-id'
  | 'player-defeated'
  | 'invalid-map-class'
  | 'invalid-dimensions'
  | 'collision-length-mismatch'
  | 'out-of-bounds'
  | 'blocked-cell'
  | 'occupied-cell';

export type StartCombatResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: StartCombatError };

export type EndTurnError = 'no-living-combatant' | 'invalid-combat-state';

export type EndTurnResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: EndTurnError };

export type GetActiveCombatantError = 'invalid-combat-state';

export type GetActiveCombatantResult =
  | { readonly ok: true; readonly value: Combatant }
  | { readonly ok: false; readonly error: GetActiveCombatantError };

export type SpellCastError = 'spell-not-known' | 'insufficient-ap' | 'invalid-combat-state';

export type SpellCastResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: SpellCastError };
