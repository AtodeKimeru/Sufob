/**
 * Movement operations — SUF-6 Phase 2
 *
 * Pure kernel functions for computing reachable movement range and executing moves
 * with MP deduction on a 4-directional orthogonal grid.
 *
 * - computeMovementRange: returns all cells reachable within MP budget using Dijkstra
 * - spendMpToMove: validates target, deducts MP, returns updated character (immutable)
 *
 * Both functions are pure: no side effects, deterministic, immutable inputs/outputs.
 * Invalid inputs return tagged-union results (ok/error) rather than throwing.
 */

import { cellInBounds, cellIndex, neighbors as getNeighbors, astar } from '../grid';
import type { Cell, GridRules } from '../grid';
import type { Character } from '../character/character';

/**
 * Reachable cell with cost from start.
 * Used in MovementRangeResult.
 */
export interface ReachableCell extends Cell {
  readonly cost: number;
}

/**
 * Result of computeMovementRange: tagged union (ok | error).
 */
export type MovementRangeResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly reachableCells: ReachableCell[];
        readonly startCell: Cell;
        readonly mpBudget: number;
        readonly totalReachable: number;
      };
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

/**
 * Result of spendMpToMove: tagged union (ok | error).
 */
export type MoveResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly character: Character;
        readonly position: Cell;
        readonly mpSpent: number;
        readonly remainingMp: number;
        readonly path: Cell[];
      };
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

/**
 * Validate MP budget for movement operations.
 * Returns error string if invalid, undefined if valid.
 *
 * Checks in order:
 * 1. Must be finite (not Infinity, not -Infinity, not NaN)
 * 2. Must be an integer
 * 3. Must be a safe integer (not beyond MAX_SAFE_INTEGER)
 * 4. Must be positive (> 0, not >= 0)
 */
function validateMpBudget(budget: number): string | undefined {
  if (!Number.isFinite(budget)) {
    return 'MP budget must be a finite integer';
  }
  if (!Number.isInteger(budget)) {
    return 'MP budget must be an integer';
  }
  if (!Number.isSafeInteger(budget)) {
    return 'MP budget must be a safe integer';
  }
  if (budget <= 0) {
    return 'MP budget must be positive';
  }
  return undefined;
}

/**
 * Check if a cell is blocked or occupied.
 * Start cell is exempt from occupancy check.
 */
function isBlocked(cell: Cell, rules: GridRules, start: Cell): boolean {
  if (!cellInBounds(cell, rules.bounds)) return true;
  const idx = cellIndex(cell, rules.bounds);
  if (rules.collision[idx] === 1) return true;
  if (cell.x === start.x && cell.y === start.y) return false;
  return rules.occupancy.has(idx) && rules.occupancy.get(idx) === true;
}

/**
 * Lazy binary min-heap for Dijkstra open set.
 * Ordered by (cost, y, x) ascending.
 *
 * NOTE: This heap is structurally identical to PriorityQueue in astar.ts
 * and ReachablePriorityQueue in reachable.ts. See astar.ts for consolidation rationale.
 */
class ReachableQueue {
  private heap: Array<{ cell: Cell; cost: number }> = [];

  push(cell: Cell, cost: number): void {
    this.heap.push({ cell, cost });
    this.bubbleUp(this.heap.length - 1);
  }

  pop(): { cell: Cell; cost: number } | undefined {
    if (this.heap.length === 0) return undefined;
    const root = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0 && last) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }
    return root;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIdx = Math.floor((index - 1) / 2);
      const current = this.heap[index];
      const parent = this.heap[parentIdx];
      if (current && parent && this.compare(current, parent) < 0) {
        this.heap[index] = parent;
        this.heap[parentIdx] = current;
        index = parentIdx;
      } else {
        break;
      }
    }
  }

  private bubbleDown(index: number): void {
    while (true) {
      let smallest = index;
      const left = 2 * index + 1;
      const right = 2 * index + 2;

      const smallestCell = this.heap[smallest];
      if (smallestCell === undefined) {
        break;
      }
      if (left < this.heap.length) {
        const leftCell = this.heap[left];
        if (leftCell && this.compare(leftCell, smallestCell) < 0) {
          smallest = left;
        }
      }
      if (right < this.heap.length) {
        const rightCell = this.heap[right];
        if (rightCell && this.compare(rightCell, smallestCell) < 0) {
          smallest = right;
        }
      }
      if (smallest !== index) {
        const swap = this.heap[smallest];
        const current = this.heap[index];
        if (swap === undefined || current === undefined) {
          break;
        }
        this.heap[smallest] = current;
        this.heap[index] = swap;
        index = smallest;
      } else {
        break;
      }
    }
  }

  private compare(a: { cell: Cell; cost: number }, b: { cell: Cell; cost: number }): number {
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (a.cell.y !== b.cell.y) return a.cell.y - b.cell.y;
    return a.cell.x - b.cell.x;
  }
}

/**
 * Compute movement range: all cells reachable within MP budget using Dijkstra.
 *
 * Validates:
 * - mpBudget: must be positive, finite, integer, safe
 * - startCell: must be in bounds
 *
 * Returns:
 * - ok: true with reachable cells sorted by (cost, y, x) if valid
 * - ok: false with error string if invalid
 *
 * Pure function: no side effects, deterministic, immutable inputs.
 */
export function computeMovementRange(
  startCell: Cell,
  mpBudget: number,
  gridRules: GridRules
): MovementRangeResult {
  // Validate MP budget
  const budgetError = validateMpBudget(mpBudget);
  if (budgetError) {
    return { ok: false, error: budgetError };
  }

  // Validate startCell is in bounds
  if (!cellInBounds(startCell, gridRules.bounds)) {
    return { ok: false, error: 'Start cell is out of bounds' };
  }

  // Dijkstra with cost tracking
  const openSet = new ReachableQueue();
  const costMap = new Map<number, number>(); // cell index -> cost from start
  const closed = new Set<number>(); // expanded cells
  const result: ReachableCell[] = [];

  const startIdx = cellIndex(startCell, gridRules.bounds);
  costMap.set(startIdx, 0);
  result.push({ ...startCell, cost: 0 });
  openSet.push(startCell, 0);

  while (!openSet.isEmpty()) {
    const current = openSet.pop();
    if (!current) break;

    const idx = cellIndex(current.cell, gridRules.bounds);

    // Skip if already closed or stale entry
    if (closed.has(idx)) continue;
    const storedCost = costMap.get(idx);
    if (storedCost === undefined || current.cost !== storedCost) {
      continue;
    }

    closed.add(idx);

    // Explore neighbors in order: N, E, S, W
    for (const neighbor of getNeighbors(current.cell)) {
      if (isBlocked(neighbor, gridRules, startCell)) continue;

      const nIdx = cellIndex(neighbor, gridRules.bounds);
      if (closed.has(nIdx)) continue;

      const tentativeCost = current.cost + 1; // MVP: always 1 cost per step

      if (tentativeCost <= mpBudget) {
        const nCost = costMap.get(nIdx);
        if (nCost === undefined || tentativeCost < nCost) {
          costMap.set(nIdx, tentativeCost);
          result.push({ ...neighbor, cost: tentativeCost });
          openSet.push(neighbor, tentativeCost);
        }
      }
    }
  }

  // Sort result by (cost, y, x) — already mostly sorted by queue, but ensure it
  result.sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  return {
    ok: true,
    value: {
      reachableCells: result,
      startCell,
      mpBudget,
      totalReachable: result.length,
    },
  };
}

/**
 * Execute a move with MP deduction.
 *
 * Validates:
 * - mpBudget: must be positive, finite, integer, safe
 * - startCell: must be in bounds
 * - targetCell: must be in bounds, not blocked, not occupied
 * - targetCell: must be reachable within mpBudget
 * - remainingMp: must not go negative
 *
 * Returns:
 * - ok: true with updated character and move metadata if valid
 * - ok: false with error string if invalid
 *
 * Pure function: input character is never mutated; returns new Character instance.
 */
export function spendMpToMove(
  character: Character,
  startCell: Cell,
  targetCell: Cell,
  mpBudget: number,
  gridRules: GridRules
): MoveResult {
  // Validate MP budget (same as computeMovementRange)
  const budgetError = validateMpBudget(mpBudget);
  if (budgetError) {
    return { ok: false, error: budgetError };
  }

  // Validate startCell is in bounds
  if (!cellInBounds(startCell, gridRules.bounds)) {
    return { ok: false, error: 'Start cell is out of bounds' };
  }

  // Validate targetCell is in bounds
  if (!cellInBounds(targetCell, gridRules.bounds)) {
    return { ok: false, error: 'Target cell is out of bounds' };
  }

  const targetIdx = cellIndex(targetCell, gridRules.bounds);

  // Check if target is occupied (must come before collision check)
  if (gridRules.occupancy.has(targetIdx) && gridRules.occupancy.get(targetIdx) === true) {
    return { ok: false, error: 'Target cell is occupied' };
  }

  // Check if target is blocked (collision)
  if (gridRules.collision[targetIdx] === 1) {
    return { ok: false, error: 'Target cell is blocked' };
  }

  // Check if target is reachable within budget using computeMovementRange
  const rangeResult = computeMovementRange(startCell, mpBudget, gridRules);

  if (!rangeResult.ok) {
    return { ok: false, error: rangeResult.error };
  }

  // Check if target is in reachable set
  const targetReachable = rangeResult.value.reachableCells.some(
    (cell) => cell.x === targetCell.x && cell.y === targetCell.y
  );

  if (!targetReachable) {
    return { ok: false, error: 'Target cell is out of movement range' };
  }

  // Get path using astar
  const pathResult = astar(startCell, targetCell, gridRules);

  if (!pathResult.ok) {
    // Should not happen if reachable check passed, but handle it
    return { ok: false, error: 'Target cell is unreachable' };
  }

  const path = pathResult.value?.path ?? [startCell];
  const mpSpent = pathResult.value?.cost ?? 0;

  // Calculate remaining MP
  const remainingMp = character.currentMp - mpSpent;

  if (remainingMp < 0) {
    // Should not happen if reachable check passed, but validate
    return { ok: false, error: 'Insufficient MP to reach target cell' };
  }

  // Create new Character instance with updated currentMp (immutable)
  const updatedCharacter: Character = {
    ...character,
    currentMp: remainingMp,
  };

  return {
    ok: true,
    value: {
      character: updatedCharacter,
      position: targetCell,
      mpSpent,
      remainingMp,
      path,
    },
  };
}
