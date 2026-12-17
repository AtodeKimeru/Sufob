/**
 * Pointer and keyboard gestures → typed combat commands (design-view D5).
 *
 * The mapper validates structural movement preconditions only: a move path must
 * be non-empty, contiguous 4-directionally from the active cell, made only of
 * cells in `reachableCells`, and no longer than the active `currentMp`. It does
 * not check AP, spell knowledge, range, whose turn it is, or line of sight; turn
 * ownership is gated by the caller and kernel rejections surface in the log.
 * "Living enemy" is target picking, which the `combat-view` spec assigns to this
 * module.
 *
 * Pure: no DOM, no kernel state, no mutation.
 */

import type { Cell } from '@sufob/kernel';
import type { Projection } from '../projection';
import type { CombatCommand } from './commands';

/**
 * Keys that end the turn. `' '`/`'Spacebar'` differ across engines and `'Enter'`
 * is a natural confirm; this is a view constant, not a game rule.
 */
export const END_TURN_KEYS: readonly string[] = Object.freeze([' ', 'Spacebar', 'Enter']);

export type OccupantLookup = (
  cell: Cell
) => { readonly id: string; readonly living: boolean } | undefined;

export type InputContext = {
  readonly projection: Projection;
  readonly playerId: string;
  readonly selectedSpellId: string | null;
  readonly occupantAt: OccupantLookup;
  // Movement fields (precomputed by the view model; the mapper stays pure).
  readonly reachableCells: Set<string>;
  readonly activeCell: Cell;
  readonly movementMode: 'idle' | 'preview' | 'dragging';
  readonly previewTarget: Cell | null;
  readonly previewPath: readonly Cell[];
  /** Active combatant's current MP: the path-length budget for a move. */
  readonly currentMp: number;
};

export type PointerMapping = { readonly cell: Cell; readonly command: CombatCommand | null };

/**
 * Maps canvas pixels to a cell plus (when a spell is selected and the cell holds
 * a living non-player combatant) a `castSpell` command. Returns `null` outside
 * the board.
 *
 * Movement handling (no spell selected):
 * - Two-click: idle + click reachable cell → `command: null` (caller enters
 *   preview); preview + click same target → emit `move` with `previewPath` only
 *   when the preview is structurally valid (see `isValidMovePath`); otherwise
 *   `command: null` (do not confirm). Preview + click elsewhere → `command:
 *   null` (caller cancels or re-previews).
 * - Click-drag: dragging + release → emit `move` only when the dragged
 *   `previewPath` is valid (contiguous, every cell in `reachableCells`, length
 *   ≤ `currentMp`); otherwise `command: null`.
 */
export function mapPointer(px: number, py: number, ctx: InputContext): PointerMapping | null {
  const cell = ctx.projection.screenToGrid(px, py);
  if (cell === null) {
    return null;
  }

  const spellId = ctx.selectedSpellId;
  if (spellId !== null) {
    const occupant = ctx.occupantAt(cell);
    const command: CombatCommand | null =
      occupant !== undefined && occupant.living && occupant.id !== ctx.playerId
        ? { kind: 'castSpell', spellId, targetId: occupant.id }
        : null;
    return { cell, command };
  }

  // No spell selected → movement logic.
  const { activeCell, reachableCells, movementMode, previewTarget, previewPath, currentMp } = ctx;

  // Clicking on your own cell: no movement command (caller may start a drag).
  if (cellsEqual(cell, activeCell)) {
    return { cell, command: null };
  }

  // Two-click: already previewing a target.
  if (movementMode === 'preview' && previewTarget !== null) {
    if (cellsEqual(cell, previewTarget)) {
      // Confirm only a structurally valid preview; never send an invalid move.
      const lastStep = previewPath[previewPath.length - 1];
      const endsAtTarget = lastStep !== undefined && cellsEqual(lastStep, previewTarget);
      if (
        endsAtTarget &&
        isReachable(previewTarget, reachableCells) &&
        isValidMovePath(activeCell, previewPath, reachableCells, currentMp)
      ) {
        return { cell, command: { kind: 'move', path: previewPath } };
      }
      return { cell, command: null };
    }
    // Click elsewhere: cancel or start a new preview (caller decides).
    return { cell, command: null };
  }

  // Click-drag: validate the dragged path on release.
  if (movementMode === 'dragging') {
    if (isValidMovePath(activeCell, previewPath, reachableCells, currentMp)) {
      return { cell, command: { kind: 'move', path: previewPath } };
    }
    return { cell, command: null };
  }

  // Idle: first click on a reachable cell → caller enters preview.
  if (isReachable(cell, reachableCells)) {
    return { cell, command: null };
  }

  return { cell, command: null };
}

/** Maps a pressed key to a command; `null` when the key is not bound. */
export function mapKey(key: string, _ctx: InputContext): CombatCommand | null {
  return END_TURN_KEYS.includes(key) ? { kind: 'endTurn' } : null;
}

function cellsEqual(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function cellsAreAdjacent(a: Cell, b: Cell): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

/** True when `cell` is a member of `reachableCells` (compared by value). */
function isReachable(cell: Cell, reachableCells: Set<string>): boolean {
  return reachableCells.has(`${cell.x},${cell.y}`);
}

/**
 * Structural move-path precondition: non-empty, no longer than `currentMp`,
 * every step in `reachableCells`, and each step orthogonally adjacent to the
 * previous one (starting from `activeCell`). Revisiting a cell is allowed as
 * long as the other preconditions hold. Game outcomes (occupancy, turn, AP)
 * are not validated here.
 */
function isValidMovePath(
  activeCell: Cell,
  path: readonly Cell[],
  reachableCells: Set<string>,
  currentMp: number
): boolean {
  if (path.length === 0 || path.length > currentMp) {
    return false;
  }
  let prev: Cell = activeCell;
  for (const step of path) {
    if (!isReachable(step, reachableCells)) {
      return false;
    }
    if (!cellsAreAdjacent(prev, step)) {
      return false;
    }
    prev = step;
  }
  return true;
}
