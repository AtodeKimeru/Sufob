/**
 * Dijkstra reachable set — ADR-002 §2.5 D5
 *
 * Computes all reachable free cells within a cost budget using Dijkstra (A* with h=0).
 * - Comparator: (cost, y, x) ascending
 * - Blocked cells: same predicate as A* (out-of-bounds, collision==1, occupied except start)
 * - Returns: sorted array of { cell, cost }, start at cost 0 included
 * - Occupancy: exclude cells with other combatants (except start)
 * - Validates: budget is positive, finite, integer, safe; start in bounds
 */

import { cellInBounds, cellIndex, neighbors } from './cell';
import type { Cell } from './cell';
import type { GridRules } from './astar';

export interface ReachableResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly value?: {
    readonly cells: Cell[];
    readonly start: Cell;
    readonly budget: number;
    readonly totalReachable: number;
  };
}

/**
 * Lazy binary min-heap for Dijkstra open set.
 * Ordered by (cost, y, x) ascending.
 *
 * NOTE: This heap is structurally identical to PriorityQueue in astar.ts
 * and ReachableQueue in movement.ts. See astar.ts for consolidation rationale.
 */
class ReachablePriorityQueue {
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
 * Check if a cell is blocked or occupied (Dijkstra predicate, same as A*).
 * Start cell is exempt from occupancy check.
 */
function isBlocked(cell: Cell, rules: GridRules, start: Cell): boolean {
  if (!cellInBounds(cell, rules.bounds)) return true;
  const idx = cellIndex(cell, rules.bounds);
  if (rules.collision[idx] === 1) return true;
  if (cell === start || (cell.x === start.x && cell.y === start.y)) return false;
  return rules.occupancy.has(idx) && rules.occupancy.get(idx) === true;
}

/**
 * Dijkstra reachable set within a budget.
 * Returns all free cells reachable within cost budget, sorted by (cost, y, x).
 * Includes start cell at cost 0.
 * Validates budget is positive, finite, integer, safe; start in bounds.
 */
export function reachable(start: Cell, budget: number, rules: GridRules): ReachableResult {
  // Validate start cell
  if (!cellInBounds(start, rules.bounds)) {
    return { ok: false, error: 'Start cell is out of bounds' };
  }

  // Validate budget
  if (!Number.isFinite(budget)) {
    return { ok: false, error: 'MP budget must be a finite integer' };
  }
  if (!Number.isInteger(budget)) {
    return { ok: false, error: 'MP budget must be an integer' };
  }
  if (!Number.isSafeInteger(budget)) {
    return { ok: false, error: 'MP budget must be a safe integer' };
  }
  if (budget <= 0) {
    return { ok: false, error: 'MP budget must be positive' };
  }

  const openSet = new ReachablePriorityQueue();
  const costMap = new Map<number, number>(); // cell index -> cost from start
  const closed = new Set<number>(); // expanded cells
  const result: Array<{ cell: Cell; cost: number }> = [];

  const startIdx = cellIndex(start, rules.bounds);
  costMap.set(startIdx, 0);
  result.push({ cell: start, cost: 0 });
  openSet.push(start, 0);

  while (!openSet.isEmpty()) {
    const current = openSet.pop();
    if (!current) break;

    const idx = cellIndex(current.cell, rules.bounds);

    // Skip if already closed or stale entry
    if (closed.has(idx)) continue;
    const storedCost = costMap.get(idx);
    if (storedCost === undefined || current.cost !== storedCost) {
      continue;
    }

    closed.add(idx);

    // Explore neighbors in order: N, E, S, W
    for (const neighbor of neighbors(current.cell)) {
      if (isBlocked(neighbor, rules, start)) continue;

      const nIdx = cellIndex(neighbor, rules.bounds);
      if (closed.has(nIdx)) continue;

      const tentativeCost = current.cost + 1; // MVP: always 1 cost per step

      if (tentativeCost <= budget) {
        const nCost = costMap.get(nIdx);
        if (nCost === undefined || tentativeCost < nCost) {
          costMap.set(nIdx, tentativeCost);
          result.push({ cell: neighbor, cost: tentativeCost });
          openSet.push(neighbor, tentativeCost);
        }
      }
    }
  }

  // Sort result by (cost, y, x) and extract cells
  result.sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (a.cell.y !== b.cell.y) return a.cell.y - b.cell.y;
    return a.cell.x - b.cell.x;
  });

  const cells = result.map((r) => r.cell);

  return {
    ok: true,
    value: {
      cells,
      start,
      budget,
      totalReachable: cells.length,
    },
  };
}
