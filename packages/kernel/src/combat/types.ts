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

export type SpellCastError =
  'spell-not-known' | 'insufficient-ap' | 'invalid-combat-state' | 'invalid-target';

export type SpellCastResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: SpellCastError };

export type SpendMpToMoveInCombatError =
  | 'invalid-combat-state'
  | 'not-active-combatant-turn'
  | 'insufficient-mp'
  | 'invalid-path'
  | 'target-occupied';

export type SpendMpToMoveInCombatResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: SpendMpToMoveInCombatError };

/**
 * Outcome of a combat, as evaluated by `evaluateCombat`.
 *
 * - `player-win`: the player is alive and every non-player combatant is defeated.
 * - `player-loss`: the player combatant is absent or defeated (this wins precedence,
 *   so a mutual kill is a loss).
 * - `ongoing`: anything else.
 */
export type CombatOutcome = 'player-win' | 'player-loss' | 'ongoing';

/**
 * Ordered events emitted by a single enemy AI turn.
 *
 * Only `runEnemyTurn` emits these; plain `castSpell` keeps its existing envelope.
 */
export type CombatEvent =
  | {
      readonly type: 'spell-cast';
      readonly combatantId: string;
      readonly spellId: string;
      readonly targetId: string;
      readonly apCost: number;
    }
  | {
      readonly type: 'damage';
      readonly combatantId: string;
      readonly amount: number;
      readonly hpAfter: number;
    }
  | {
      readonly type: 'turn-end';
      readonly fromId: string;
      readonly toId: string;
      readonly round: number;
    }
  | {
      readonly type: 'combat-end';
      readonly outcome: Exclude<CombatOutcome, 'ongoing'>;
    };

export type EnemyTurnError = 'invalid-combat-state' | 'not-enemy-turn' | 'no-living-combatant';

export type EnemyTurnResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly state: CombatState;
        readonly events: readonly CombatEvent[];
      };
    }
  | { readonly ok: false; readonly error: EnemyTurnError };

/**
 * Input to the endCombat command.
 * Accepts full CombatOutcome; validation rejects 'ongoing' at runtime.
 */
export type EndCombatInput = {
  readonly state: CombatState;
  readonly outcome: CombatOutcome;
  readonly xp: number;
};

/**
 * Error returned by endCombat.
 * - 'invalid-combat-state': input state is malformed
 * - 'invalid-outcome': outcome is 'ongoing'
 * - string: propagated awardXp validation message
 */
export type EndCombatError = 'invalid-combat-state' | 'invalid-outcome' | string;

/**
 * Result of the endCombat command.
 * On success: terminal outcome, updated player character (MP synced, XP applied on win),
 * updated combatants (MP synced), and CombatEnded event.
 */
export type EndCombatResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly outcome: Exclude<CombatOutcome, 'ongoing'>;
        readonly playerCharacter: Character;
        readonly combatants: readonly Combatant[];
        readonly event: {
          readonly type: 'combat-end';
          readonly outcome: Exclude<CombatOutcome, 'ongoing'>;
        };
      };
    }
  | { readonly ok: false; readonly error: EndCombatError };
