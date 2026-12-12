/**
 * A* pathfinding — ADR-002 §2.5 D5
 *
 * Finds shortest path from start to goal on a 4-way orthogonal grid.
 * - Heuristic: Manhattan distance (admissible and consistent for 4-way, unit cost)
 * - Open set: Lazy binary min-heap ordered by (f, y, x) where f = g + h
 * - Blocked cells: out-of-bounds, collision==1, or occupied (except start)
 * - Goal test: only on pop (non-stale), after blocked/occupied check
 * - Start===goal: returns cost 0 path before checks
 * - Stale entries: skip if entry.g !== gScore[cell]
 * - Determinism: comparator (f, y, x) with no fallback to insertion order
 * - Bounds: at most width * height non-stale expansions (defensive)
 */

import { cellInBounds, cellIndex, neighbors } from './cell';
import type { Cell, GridBounds } from './cell';

export interface GridRules {
  readonly bounds: GridBounds;
  readonly collision: Uint8Array; // 1 = blocks movement
  readonly occupancy: Map<number, boolean>; // cell index -> true if occupied by another combatant
}

export interface PathResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly value?: {
    readonly path: Cell[];
    readonly cost: number;
  };
}

/**
 * Lazy binary min-heap for A* open set.
 * Ordered by (f, y, x) ascending. Comparator is total order; no insertion-order fallback.
 *
 * NOTE: This heap is structurally identical to ReachablePriorityQueue in reachable.ts
 * and ReachableQueue in movement.ts. All three use the same bubbleUp/bubbleDown/compare
 * pattern. They are kept separate (not consolidated) because:
 * - A* needs { cell, g, f } (cost + heuristic); Dijkstra needs { cell, cost } (cost only)
 * - Field name differences prevent generic consolidation without union types or wrappers
 * - Each algorithm owns its heap for clarity and type safety
 * - The final sort in each algorithm gates determinism, not heap ordering
 * - This is a deliberate trade-off: 3 simple, readable implementations over 1 complex generic
 * See AGENTS.md §1: "Incremental Changes: Prefer incremental, focused changes"
 */
class PriorityQueue {
  private heap: Array<{ cell: Cell; g: number; f: number }> = [];

  push(cell: Cell, g: number, f: number): void {
    this.heap.push({ cell, g, f });
    this.bubbleUp(this.heap.length - 1);
  }

  pop(): { cell: Cell; g: number; f: number } | undefined {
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

  private compare(a: { cell: Cell; f: number }, b: { cell: Cell; f: number }): number {
    if (a.f !== b.f) return a.f - b.f;
    if (a.cell.y !== b.cell.y) return a.cell.y - b.cell.y;
    return a.cell.x - b.cell.x;
  }
}

/**
 * Manhattan distance heuristic: |x - goalX| + |y - goalY|
 */
function heuristic(cell: Cell, goal: Cell): number {
  return Math.abs(cell.x - goal.x) + Math.abs(cell.y - goal.y);
}

/**
 * Check if a cell is blocked or occupied.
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
 * A* pathfinding from start to goal.
 * Returns path including both start and goal; cost is sum of step costs (always 1 per step in MVP).
 * Returns { ok: false, error: "unreachable" } if goal is unreachable or invalid.
 */
export function astar(start: Cell, goal: Cell, rules: GridRules): PathResult {
  // Validate bounds
  if (!cellInBounds(start, rules.bounds)) {
    return { ok: false, error: 'Start cell is out of bounds' };
  }
  if (!cellInBounds(goal, rules.bounds)) {
    return { ok: false, error: 'goal cell is out of bounds' };
  }

  // Start===goal: return cost 0 path before checks
  if (start.x === goal.x && start.y === goal.y) {
    return { ok: true, value: { path: [start], cost: 0 } };
  }

  // Goal must be free
  if (isBlocked(goal, rules, start)) {
    return { ok: false, error: 'unreachable' };
  }

  const openSet = new PriorityQueue();
  const gScore = new Map<number, number>(); // cell index -> cost from start
  const cameFrom = new Map<number, Cell>(); // cell index -> previous cell

  const startIdx = cellIndex(start, rules.bounds);
  gScore.set(startIdx, 0);

  const h = heuristic(start, goal);
  openSet.push(start, 0, h);

  let expansions = 0;
  const maxExpansions = rules.bounds.width * rules.bounds.height;

  while (!openSet.isEmpty()) {
    const current = openSet.pop();
    if (!current) break;

    const idx = cellIndex(current.cell, rules.bounds);
    const currentG = gScore.get(idx);

    // Skip stale entries
    if (currentG === undefined || current.g !== currentG) {
      continue;
    }

    expansions++;
    if (expansions > maxExpansions) {
      return { ok: false, error: 'unreachable' };
    }

    // Goal test on non-stale pop
    if (current.cell.x === goal.x && current.cell.y === goal.y) {
      // Reconstruct path
      const path: Cell[] = [];
      let curr = goal;
      while (true) {
        path.unshift(curr);
        const currIdx = cellIndex(curr, rules.bounds);
        const prev = cameFrom.get(currIdx);
        if (!prev) break;
        curr = prev;
      }
      return { ok: true, value: { path, cost: current.g } };
    }

    // Explore neighbors in order: N, E, S, W
    for (const neighbor of neighbors(current.cell)) {
      if (isBlocked(neighbor, rules, start)) continue;

      const nIdx = cellIndex(neighbor, rules.bounds);
      const tentativeG = current.g + 1; // MVP: always 1 MP per step

      const nG = gScore.get(nIdx);
      if (nG === undefined || tentativeG < nG) {
        cameFrom.set(nIdx, current.cell);
        gScore.set(nIdx, tentativeG);
        const f = tentativeG + heuristic(neighbor, goal);
        openSet.push(neighbor, tentativeG, f);
      }
    }
  }

  return { ok: false, error: 'unreachable' };
}
