/**
 * Pure `CombatState` → render-snapshot projection (design-view D1).
 *
 * No DOM, no PixiJS: the canvas controller consumes this snapshot and therefore
 * holds no kernel type. Everything here is a plain value derived from the state.
 */

import { combatantsOnBoard } from '@sufob/kernel';
import type { Cell, CombatState, GridBounds } from '@sufob/kernel';

export type CanvasCombatant = {
  readonly id: string;
  readonly name: string;
  readonly cell: Cell;
  readonly hp: number;
  readonly maxHp: number;
  readonly ap: number;
  readonly mp: number;
  readonly isPlayer: boolean;
  readonly isActive: boolean;
  readonly defeated: boolean;
};

export type CanvasSnapshot = {
  readonly mapId: string;
  readonly width: number;
  readonly height: number;
  readonly combatants: readonly CanvasCombatant[];
  readonly reachableCells: readonly Cell[];
  readonly previewPath: readonly Cell[];
};

/**
 * Coarse render snapshot. Combatants follow `state.combatants` order (not the
 * board's `(y, x)` order) so re-rendering the same state produces the same child
 * order. A combatant without a board cell is skipped; `startCombat` guarantees
 * placement today.
 */
export function buildCanvasSnapshot(
  state: CombatState,
  reachableCells: readonly Cell[] = [],
  previewPath: readonly Cell[] = []
): CanvasSnapshot {
  const cellById = new Map<string, Cell>();
  for (const onBoard of combatantsOnBoard(state.board)) {
    cellById.set(onBoard.id, onBoard.cell);
  }

  const activeId = state.turnOrder[state.activeIndex];
  const combatants: CanvasCombatant[] = [];

  for (const combatant of state.combatants) {
    const cell = cellById.get(combatant.id);
    if (cell === undefined) {
      continue;
    }
    combatants.push({
      id: combatant.id,
      name: combatant.character.name,
      cell,
      hp: combatant.character.currentHp,
      maxHp: combatant.character.maxHp,
      ap: combatant.currentAp,
      mp: combatant.currentMp,
      isPlayer: combatant.id === state.playerId,
      isActive: combatant.id === activeId,
      defeated: combatant.character.currentHp <= 0,
    });
  }

  return {
    mapId: state.board.mapId,
    width: state.board.bounds.width,
    height: state.board.bounds.height,
    combatants,
    reachableCells,
    previewPath,
  };
}

/** Every cell of the board in row-major order, `y * width + x`. */
export function tileCells(bounds: GridBounds): Cell[] {
  const cells: Cell[] = [];
  for (let y = 0; y < bounds.height; y += 1) {
    for (let x = 0; x < bounds.width; x += 1) {
      cells.push({ x, y });
    }
  }
  return cells;
}
