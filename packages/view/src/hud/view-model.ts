/**
 * Coarse HUD view model (design-view D3), a pure function of kernel state.
 *
 * No React, no DOM, no caching, no clock: two calls with the same arguments return
 * deeply equal values and never mutate the input state.
 */

import { evaluateCombat, getActiveCombatant, listKnownSpells } from '@sufob/kernel';
import type { CombatState } from '@sufob/kernel';
import type { GameOutcome } from '../game/game-loop';

export type HudSpell = {
  readonly id: string;
  readonly name: string;
  readonly apCost: number;
  /** AP only: `apCost <= active.currentAp`, per the `combat-view` spec. */
  readonly castable: boolean;
  /** Icon placeholder for the spell (colored square emoji). */
  readonly icon: string;
};

export type HudCombatant = {
  readonly id: string;
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly ap: number;
  readonly mp: number;
  readonly isPlayer: boolean;
  readonly isActive: boolean;
  readonly defeated: boolean;
};

export type HudStatus =
  | { readonly kind: 'starting' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'error'; readonly message: string };

export type HudViewModel = {
  /** `false` only for a malformed `CombatState` (no resolvable active combatant). */
  readonly valid: boolean;
  readonly round: number;
  readonly activeId: string;
  readonly activeName: string;
  readonly ap: number;
  readonly mp: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly isPlayerTurn: boolean;
  readonly outcome: GameOutcome;
  readonly canIssueCommands: boolean;
  readonly spells: readonly HudSpell[];
  readonly combatants: readonly HudCombatant[];
};

function projectCombatants(state: CombatState): HudCombatant[] {
  const activeId = state.turnOrder[state.activeIndex];
  return state.combatants.map((combatant) => ({
    id: combatant.id,
    name: combatant.character.name,
    hp: combatant.character.currentHp,
    maxHp: combatant.character.maxHp,
    ap: combatant.currentAp,
    mp: combatant.currentMp,
    isPlayer: combatant.id === state.playerId,
    isActive: combatant.id === activeId,
    defeated: combatant.character.currentHp <= 0,
  }));
}

/**
 * `selectedSpellId` is view-UI input and is not part of the model: the selected
 * spell is derived in `SpellBar` (`id === selectedSpellId`) so the model stays a
 * pure function of kernel state plus one scalar, and no `selected` flag is stored.
 */
export function buildHudViewModel(
  state: CombatState,
  _selectedSpellId: string | null
): HudViewModel {
  const combatants = projectCombatants(state);
  const outcome = evaluateCombat(state);
  const activeResult = getActiveCombatant(state);

  if (!activeResult.ok) {
    return {
      valid: false,
      round: state.round,
      activeId: '',
      activeName: '',
      ap: 0,
      mp: 0,
      hp: 0,
      maxHp: 0,
      isPlayerTurn: false,
      outcome,
      canIssueCommands: false,
      spells: [],
      combatants,
    };
  }

  const active = activeResult.value;
  const isPlayerTurn = active.id === state.playerId;

  // Spell ID to colored square emoji mapping (placeholder icons)
  const spellIconMap: Record<string, string> = {
    'spell-strike': '🟥',
    'spell-spark': '🟦',
    'spell-mend': '🟩',
    'spell-shove': '🟨',
    'spell-burst': '🟪',
  };

  const spells: HudSpell[] = listKnownSpells(active.character).map((spell) => ({
    id: spell.id,
    name: spell.name,
    apCost: spell.apCost,
    castable: spell.apCost <= active.currentAp,
    icon: spellIconMap[spell.id] ?? '⬜',
  }));

  return {
    valid: true,
    round: state.round,
    activeId: active.id,
    activeName: active.character.name,
    ap: active.currentAp,
    mp: active.currentMp,
    hp: active.character.currentHp,
    maxHp: active.character.maxHp,
    isPlayerTurn,
    outcome,
    canIssueCommands: isPlayerTurn && outcome === 'ongoing',
    spells,
    combatants,
  };
}
