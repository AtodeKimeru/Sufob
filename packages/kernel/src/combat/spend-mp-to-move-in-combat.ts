/**
 * Combat movement operation: spendMpToMoveInCombat.
 *
 * Moves the active combatant along a provided path, spending MP from
 * Combatant.currentMp (not Character.currentMp). Validates path contiguity,
 * bounds, blocking, and occupancy. Returns a new CombatState with updated
 * position and deducted MP. The input state is never mutated.
 */

import type { Cell } from '../grid/cell';
import { cellInBounds } from '../grid/cell';
import { combatantAt, combatantsOnBoard, isCellBlocked, moveCombatant } from '../grid/board';
import type { Combatant, CombatState, SpendMpToMoveInCombatResult } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isValidCombatState(state: any): state is CombatState {
  return (
    state &&
    typeof state === 'object' &&
    Array.isArray(state.turnOrder) &&
    typeof state.activeIndex === 'number' &&
    typeof state.round === 'number' &&
    Array.isArray(state.combatants) &&
    state.activeIndex >= 0 &&
    state.activeIndex < state.turnOrder.length &&
    state.turnOrder.every((id: string) => state.combatants.some((c: Combatant) => c.id === id))
  );
}

function cellsAreAdjacent(a: Cell, b: Cell): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

function getPathStep(path: readonly Cell[], index: number): Cell {
  const step = path[index];
  if (step === undefined) {
    throw new Error(`Path index ${index} out of bounds`);
  }
  return step;
}

export function spendMpToMoveInCombat(
  state: CombatState,
  path: readonly Cell[],
  combatantId?: string
): SpendMpToMoveInCombatResult {
  // 1. invalid-combat-state
  if (!isValidCombatState(state)) {
    return { ok: false, error: 'invalid-combat-state' };
  }

  // 2. not-active-combatant-turn
  // If combatantId is provided, validate it's the active combatant's turn
  // If not provided, default to the active combatant (backward compatible)
  const activeId = state.turnOrder[state.activeIndex];
  if (activeId === undefined) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  const moverId = combatantId ?? activeId;
  if (moverId !== activeId) {
    return { ok: false, error: 'not-active-combatant-turn' };
  }

  // Get the active combatant
  const activeCombatant = state.combatants.find((c) => c.id === activeId);
  if (!activeCombatant) {
    return { ok: false, error: 'invalid-combat-state' };
  }

  // 3. insufficient-mp
  if (path.length > activeCombatant.currentMp) {
    return { ok: false, error: 'insufficient-mp' };
  }

  // 4. invalid-path (empty path)
  if (path.length === 0) {
    return { ok: false, error: 'invalid-path' };
  }

  // Find active combatant's current cell on the board
  const boardOccupants = combatantsOnBoard(state.board);
  const activeOnBoard = boardOccupants.find((o) => o.id === activeId);
  if (!activeOnBoard) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  const originCell = activeOnBoard.cell;

  // Validate path contiguity: first step adjacent to origin
  const firstStep = getPathStep(path, 0);
  if (!cellsAreAdjacent(originCell, firstStep)) {
    return { ok: false, error: 'invalid-path' };
  }

  // Validate path contiguity: consecutive steps adjacent
  for (let i = 1; i < path.length; i += 1) {
    const prev = getPathStep(path, i - 1);
    const curr = getPathStep(path, i);
    if (!cellsAreAdjacent(prev, curr)) {
      return { ok: false, error: 'invalid-path' };
    }
  }

  // Validate each step: in bounds, not blocked, intermediate cells not occupied
  for (let i = 0; i < path.length; i += 1) {
    const step = getPathStep(path, i);
    const isFinalStep = i === path.length - 1;

    // Out of bounds
    if (!cellInBounds(step, state.board.bounds)) {
      return { ok: false, error: 'invalid-path' };
    }

    // Blocked cell
    if (isCellBlocked(state.board, step)) {
      return { ok: false, error: 'invalid-path' };
    }

    // Occupied cell
    const occupant = combatantAt(state.board, step);
    if (occupant !== undefined && occupant !== activeId) {
      if (isFinalStep) {
        // Final cell occupied by another combatant
        return { ok: false, error: 'target-occupied' };
      }
      // Intermediate cell occupied
      return { ok: false, error: 'invalid-path' };
    }
  }

  // All validations passed — compute new state
  const newMp = activeCombatant.currentMp - path.length;
  const finalCell = getPathStep(path, path.length - 1);

  // Build new combatants array with updated MP for active combatant
  // character.currentMp is NOT modified (only Combatant.currentMp changes)
  const newCombatants = state.combatants.map((c) => {
    if (c.id === activeId) {
      return {
        ...c,
        currentMp: newMp,
      };
    }
    return c;
  });

  // Move combatant on board
  const moveResult = moveCombatant(state.board, activeId, originCell, finalCell);
  if (!moveResult.ok) {
    // Should not happen given our validation, but map errors for safety
    const error = moveResult.error;
    if (error === 'occupied-cell') {
      return { ok: false, error: 'target-occupied' };
    }
    return { ok: false, error: 'invalid-path' };
  }

  const newState: CombatState = {
    playerId: state.playerId,
    combatants: Object.freeze(newCombatants),
    turnOrder: state.turnOrder,
    activeIndex: state.activeIndex,
    round: state.round,
    board: moveResult.value,
  };

  return { ok: true, value: Object.freeze(newState) };
}
