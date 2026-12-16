/**
 * Immutable combat board per OpenSpec change `combat-grid-board` D3–D7.
 *
 * A board is created from combat `MapRules`, records at most one combatant per
 * cell and is never mutated: `placeCombatant` returns a new board. All
 * functions return tagged unions or `undefined` and never throw. Integer-only;
 * occupancy is stored row-major (`i = y * width + x`) so enumeration in index
 * order is already sorted by `(y, x)` and never depends on insertion order.
 *
 * Board state is keyed by board identity (D4a). A copied, cloned or
 * deserialized board is unknown to the kernel and is not save-safe.
 */

import { type Cell, cellInBounds, cellIndex, type GridBounds } from './cell';
import type { MapRules } from '../map/types';

const MAX_DIMENSION = 256;

/** Opaque board handle: only `bounds` and `mapId` are public. */
export type CombatBoard = {
  readonly bounds: Readonly<GridBounds>;
  readonly mapId: string;
};

export type BoardCreationError =
  'invalid-map-class' | 'invalid-dimensions' | 'collision-length-mismatch';

export type PlacementError =
  | 'unknown-board'
  | 'invalid-combatant-id'
  | 'out-of-bounds'
  | 'blocked-cell'
  | 'occupied-cell'
  | 'combatant-not-at-origin'
  | 'duplicate-combatant-id';

export type CombatBoardResult =
  { ok: true; value: CombatBoard } | { ok: false; error: BoardCreationError };

export type PlacementResult =
  { ok: true; value: CombatBoard } | { ok: false; error: PlacementError };

export type CombatantOnBoard = { id: string; cell: Cell };

type BoardState = {
  readonly collision: Uint8Array;
  readonly occupants: readonly (string | undefined)[];
};

/** Module-private state, looked up by board identity only (never iterated). */
const boardState = new WeakMap<CombatBoard, BoardState>();

function isValidDimension(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_DIMENSION;
}

function makeBoard(
  bounds: Readonly<GridBounds>,
  mapId: string,
  collision: Uint8Array,
  occupants: readonly (string | undefined)[]
): CombatBoard {
  const board: CombatBoard = Object.freeze({ bounds, mapId });
  boardState.set(board, { collision, occupants: Object.freeze(occupants) });
  return board;
}

/**
 * Validates in fixed order: (1) `mapClass` → `invalid-map-class`,
 * (2) `width`/`height` → `invalid-dimensions`, (3) `collision.length` →
 * `collision-length-mismatch`. First failing check wins. Input is not mutated.
 */
export function createCombatBoard(mapRules: MapRules): CombatBoardResult {
  if (mapRules.mapClass !== 'combat') {
    return { ok: false, error: 'invalid-map-class' };
  }
  const { width, height } = mapRules;
  if (!isValidDimension(width) || !isValidDimension(height)) {
    return { ok: false, error: 'invalid-dimensions' };
  }
  const cellCount = width * height;
  if (mapRules.collision.length !== cellCount) {
    return { ok: false, error: 'collision-length-mismatch' };
  }
  const bounds: Readonly<GridBounds> = Object.freeze({ width, height });
  const collision = new Uint8Array(mapRules.collision);
  const occupants = new Array<string | undefined>(cellCount).fill(undefined);
  return { ok: true, value: makeBoard(bounds, mapRules.mapId, collision, occupants) };
}

/**
 * Validates in fixed order: (1) board known → `unknown-board`, (2) id non-empty
 * → `invalid-combatant-id`, (3) cell in bounds → `out-of-bounds`, (4) cell not
 * blocked → `blocked-cell`, (5) cell free → `occupied-cell`, (6) id not already
 * on the board → `duplicate-combatant-id`. On success returns a new board; the
 * input board is never modified and never overwritten.
 */
export function placeCombatant(
  board: CombatBoard,
  combatantId: string,
  cell: Cell
): PlacementResult {
  const state = boardState.get(board);
  if (state === undefined) {
    return { ok: false, error: 'unknown-board' };
  }
  if (combatantId === '') {
    return { ok: false, error: 'invalid-combatant-id' };
  }
  if (!cellInBounds(cell, board.bounds)) {
    return { ok: false, error: 'out-of-bounds' };
  }
  const index = cellIndex(cell, board.bounds);
  if (state.collision[index] === 1) {
    return { ok: false, error: 'blocked-cell' };
  }
  if (state.occupants[index] !== undefined) {
    return { ok: false, error: 'occupied-cell' };
  }
  if (state.occupants.includes(combatantId)) {
    return { ok: false, error: 'duplicate-combatant-id' };
  }
  const occupants = state.occupants.slice();
  occupants[index] = combatantId;
  return { ok: true, value: makeBoard(board.bounds, board.mapId, state.collision, occupants) };
}

/** Id on the cell, or `undefined` for a free, out-of-bounds or unknown-board cell. */
export function combatantAt(board: CombatBoard, cell: Cell): string | undefined {
  const state = boardState.get(board);
  if (state === undefined) {
    return undefined;
  }
  if (!cellInBounds(cell, board.bounds)) {
    return undefined;
  }
  return state.occupants[cellIndex(cell, board.bounds)];
}

/**
 * All combatants as `{ id, cell }`, sorted by `(cell.y, cell.x)` ascending.
 * Row-major index order equals `(y, x)` order; ties are impossible because a
 * cell holds at most one combatant. Returns `[]` for an unknown board and a
 * fresh array on every call.
 */
export function combatantsOnBoard(board: CombatBoard): CombatantOnBoard[] {
  const state = boardState.get(board);
  if (state === undefined) {
    return [];
  }
  const { width } = board.bounds;
  const result: CombatantOnBoard[] = [];
  for (let index = 0; index < state.occupants.length; index += 1) {
    const id = state.occupants[index];
    if (id !== undefined) {
      result.push({ id, cell: { x: index % width, y: Math.floor(index / width) } });
    }
  }
  return result;
}

/**
 * Returns `true` if the cell is blocked (collision === 1) on this board.
 * Returns `false` for out-of-bounds or unknown-board cells.
 */
export function isCellBlocked(board: CombatBoard, cell: Cell): boolean {
  const state = boardState.get(board);
  if (state === undefined) {
    return false;
  }
  if (!cellInBounds(cell, board.bounds)) {
    return false;
  }
  return state.collision[cellIndex(cell, board.bounds)] === 1;
}

/**
 * Moves a combatant from `fromCell` to `toCell` on the board.
 *
 * Validates in order:
 * 1. board known → `unknown-board`
 * 2. combatantId non-empty → `invalid-combatant-id`
 * 3. fromCell in bounds → `out-of-bounds`
 * 4. fromCell occupied by `combatantId` → otherwise not movable
 * 5. toCell in bounds → `out-of-bounds`
 * 6. toCell not blocked → `blocked-cell`
 * 7. toCell not occupied by another combatant → `occupied-cell`
 *
 * Returns a new board with the origin cleared and the target occupied.
 * The input board is never modified.
 */
export function moveCombatant(
  board: CombatBoard,
  combatantId: string,
  fromCell: Cell,
  toCell: Cell
): PlacementResult {
  const state = boardState.get(board);
  if (state === undefined) {
    return { ok: false, error: 'unknown-board' };
  }
  if (combatantId === '') {
    return { ok: false, error: 'invalid-combatant-id' };
  }
  if (!cellInBounds(fromCell, board.bounds)) {
    return { ok: false, error: 'out-of-bounds' };
  }
  const fromIndex = cellIndex(fromCell, board.bounds);
  if (state.occupants[fromIndex] !== combatantId) {
    return { ok: false, error: 'combatant-not-at-origin' };
  }
  if (!cellInBounds(toCell, board.bounds)) {
    return { ok: false, error: 'out-of-bounds' };
  }
  const toIndex = cellIndex(toCell, board.bounds);
  if (state.collision[toIndex] === 1) {
    return { ok: false, error: 'blocked-cell' };
  }
  if (toIndex !== fromIndex && state.occupants[toIndex] !== undefined) {
    return { ok: false, error: 'occupied-cell' };
  }
  const occupants = state.occupants.slice();
  occupants[fromIndex] = undefined;
  occupants[toIndex] = combatantId;
  return { ok: true, value: makeBoard(board.bounds, board.mapId, state.collision, occupants) };
}
