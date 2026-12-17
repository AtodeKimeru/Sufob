/**
 * Coarse HUD view model (design-view D3), a pure function of kernel state.
 *
 * No React, no DOM, no caching, no clock: two calls with the same arguments return
 * deeply equal values and never mutate the input state.
 */

import {
  evaluateCombat,
  getActiveCombatant,
  listKnownSpells,
  reachable,
  astar,
  combatantsOnBoard,
  cellIndex,
  cellInBounds,
  isCellBlocked,
} from '@sufob/kernel';
import type { CombatState, Cell, GridRules } from '@sufob/kernel';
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
  readonly maxMp: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly isPlayerTurn: boolean;
  readonly outcome: GameOutcome;
  readonly canIssueCommands: boolean;
  readonly spells: readonly HudSpell[];
  readonly combatants: readonly HudCombatant[];
  readonly reachableCells: readonly Cell[];
  readonly previewPath: readonly Cell[];
  readonly previewMpCost: number;
};

function projectCombatants(state: CombatState): HudCombatant[] {
  const activeId = state.turnOrder[state.activeIndex]!;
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
 * Build occupancy map for movement: all combatants on board except the active one.
 * Occupancy is a Map<cellIndex, boolean> where true means blocked.
 * cellIndex = y * width + x
 */
function buildOccupancyMap(state: CombatState, activeId: string): Map<number, boolean> {
  const bounds = state.board.bounds;
  const onBoard = combatantsOnBoard(state.board);
  const occupancy = new Map<number, boolean>();

  for (const combatant of onBoard) {
    if (combatant.id === activeId) continue; // Active combatant can move out of their cell
    // Every non-active occupant blocks, including defeated ones: the kernel
    // `spendMpToMoveInCombat` rejects any non-active occupant.
    const index = cellIndex(combatant.cell, bounds);
    occupancy.set(index, true);
  }

  return occupancy;
}

/**
 * Get the active combatant's cell from the board.
 */
function getActiveCell(state: CombatState): Cell | null {
  const activeId = state.turnOrder[state.activeIndex]!;
  const onBoard = combatantsOnBoard(state.board);
  const activeOnBoard = onBoard.find((c) => c.id === activeId);
  return activeOnBoard ? activeOnBoard.cell : null;
}

/**
 * Compute reachable cells for the active combatant.
 */
function computeReachableCells(state: CombatState, activeCell: Cell, maxMp: number): Cell[] {
  const bounds = state.board.bounds;
  const width = bounds.width;
  const height = bounds.height;
  const collision = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const cell = { x, y };
      collision[idx] = cellInBounds(cell, bounds) && isCellBlocked(state.board, cell) ? 1 : 0;
    }
  }

  const activeId = state.turnOrder[state.activeIndex]!;
  const occupancy = buildOccupancyMap(state, activeId);

  const rules: GridRules = {
    bounds,
    collision,
    occupancy,
  };

  const result = reachable(activeCell, maxMp, rules);

  if (!result.ok || !result.value) return [];
  return result.value.cells;
}

/**
 * Compute preview path using A* from active cell to target.
 */
function computePreviewPath(state: CombatState, activeCell: Cell, target: Cell): Cell[] {
  const bounds = state.board.bounds;
  const width = bounds.width;
  const height = bounds.height;
  const collision = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const cell = { x, y };
      collision[idx] = cellInBounds(cell, bounds) && isCellBlocked(state.board, cell) ? 1 : 0;
    }
  }

  const activeId = state.turnOrder[state.activeIndex]!;
  const occupancy = buildOccupancyMap(state, activeId);

  const rules: GridRules = {
    bounds,
    collision,
    occupancy,
  };

  const result = astar(activeCell, target, rules);

  if (!result.ok || !result.value) return [];
  // Exclude the start cell (active position) from the path
  return result.value.path.slice(1);
}

/**
 * `selectedSpellId` is view-UI input and is not part of the model: the selected
 * spell is derived in `SpellBar` (`id === selectedSpellId`) so the model stays a
 * pure function of kernel state plus one scalar, and no `selected` flag is stored.
 *
 * `previewTarget` is an optional view-UI input for path preview.
 */
export function buildHudViewModel(
  state: CombatState,
  _selectedSpellId: string | null,
  _previewTarget: Cell | null = null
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
      maxMp: 0,
      hp: 0,
      maxHp: 0,
      isPlayerTurn: false,
      outcome,
      canIssueCommands: false,
      spells: [],
      combatants,
      reachableCells: [],
      previewPath: [],
      previewMpCost: 0,
    };
  }

  const active = activeResult.value;
  const isPlayerTurn = active.id === state.playerId;
  const activeCell = getActiveCell(state);

  if (!activeCell) {
    return {
      valid: false,
      round: state.round,
      activeId: active.id,
      activeName: active.character.name,
      ap: active.currentAp,
      mp: active.currentMp,
      maxMp: active.character.maxMp,
      hp: active.character.currentHp,
      maxHp: active.character.maxHp,
      isPlayerTurn,
      outcome,
      canIssueCommands: false,
      spells: [],
      combatants,
      reachableCells: [],
      previewPath: [],
      previewMpCost: 0,
    };
  }

  const maxMp = active.character.maxMp;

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

  // Compute reachable cells using kernel's reachable function
  const reachableCells = computeReachableCells(state, activeCell, active.currentMp);
  const reachableCellKeys = new Set(reachableCells.map((cell) => `${cell.x},${cell.y}`));

  // Compute a preview path only when the target is reachable within the current
  // MP budget; the A* result must be non-empty and within `currentMp` as well.
  let previewPath: Cell[] = [];
  let previewMpCost = 0;
  if (_previewTarget !== null && reachableCellKeys.has(`${_previewTarget.x},${_previewTarget.y}`)) {
    const candidatePath = computePreviewPath(state, activeCell, _previewTarget);
    if (candidatePath.length > 0 && candidatePath.length <= active.currentMp) {
      previewPath = candidatePath;
      previewMpCost = candidatePath.length;
    }
  }

  return {
    valid: true,
    round: state.round,
    activeId: active.id,
    activeName: active.character.name,
    ap: active.currentAp,
    mp: active.currentMp,
    maxMp,
    hp: active.character.currentHp,
    maxHp: active.character.maxHp,
    isPlayerTurn,
    outcome,
    canIssueCommands: isPlayerTurn && outcome === 'ongoing',
    spells,
    combatants,
    reachableCells,
    previewPath,
    previewMpCost,
  };
}
