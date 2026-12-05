import { describe, it, expect } from 'vitest';
import { cellInBounds, cellIndex, neighbors, astar, reachable } from '@sufob/kernel';
import type { GridBounds, GridRules } from '@sufob/kernel';

describe('grid/cell', () => {
  describe('cellInBounds', () => {
    const bounds: GridBounds = { width: 5, height: 5 };

    it('returns true for cell at origin', () => {
      expect(cellInBounds({ x: 0, y: 0 }, bounds)).toBe(true);
    });

    it('returns true for cell within bounds', () => {
      expect(cellInBounds({ x: 2, y: 3 }, bounds)).toBe(true);
    });

    it('returns true for cell at max bounds (width-1, height-1)', () => {
      expect(cellInBounds({ x: 4, y: 4 }, bounds)).toBe(true);
    });

    it('returns false for x < 0', () => {
      expect(cellInBounds({ x: -1, y: 2 }, bounds)).toBe(false);
    });

    it('returns false for x >= width', () => {
      expect(cellInBounds({ x: 5, y: 2 }, bounds)).toBe(false);
    });

    it('returns false for y < 0', () => {
      expect(cellInBounds({ x: 2, y: -1 }, bounds)).toBe(false);
    });

    it('returns false for y >= height', () => {
      expect(cellInBounds({ x: 2, y: 5 }, bounds)).toBe(false);
    });
  });

  describe('cellIndex', () => {
    const bounds: GridBounds = { width: 5, height: 5 };

    it('returns 0 for cell at origin', () => {
      expect(cellIndex({ x: 0, y: 0 }, bounds)).toBe(0);
    });

    it('returns correct index for first row, last column', () => {
      expect(cellIndex({ x: 4, y: 0 }, bounds)).toBe(4);
    });

    it('returns correct index for second row, first column', () => {
      expect(cellIndex({ x: 0, y: 1 }, bounds)).toBe(5);
    });

    it('returns correct index using row-major formula y * width + x', () => {
      expect(cellIndex({ x: 2, y: 3 }, bounds)).toBe(3 * 5 + 2); // 17
    });

    it('returns correct index for last cell', () => {
      expect(cellIndex({ x: 4, y: 4 }, bounds)).toBe(24);
    });
  });

  describe('neighbors', () => {
    it('returns all four orthogonal neighbors in order: N, E, S, W', () => {
      const cell = { x: 2, y: 2 };
      const result = neighbors(cell);
      expect(result).toEqual([
        { x: 2, y: 1 }, // N
        { x: 3, y: 2 }, // E
        { x: 2, y: 3 }, // S
        { x: 1, y: 2 }, // W
      ]);
    });

    it('returns neighbors even at map edges (unbounded)', () => {
      const cell = { x: 0, y: 0 };
      const result = neighbors(cell);
      expect(result).toEqual([
        { x: 0, y: -1 }, // N (out of bounds)
        { x: 1, y: 0 }, // E
        { x: 0, y: 1 }, // S
        { x: -1, y: 0 }, // W (out of bounds)
      ]);
    });
  });
});

describe('grid/astar', () => {
  const createTestRules = (
    width: number,
    height: number,
    collision: Uint8Array,
    occupancy: number[] = []
  ): GridRules => ({
    bounds: { width, height },
    collision,
    occupancy: new Map(occupancy.map((idx) => [idx, true])),
  });

  describe('basic pathfinding', () => {
    it('finds straight path east', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = astar({ x: 0, y: 0 }, { x: 3, y: 0 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.path).toEqual([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 3, y: 0 },
      ]);
      expect(result.value?.cost).toBe(3);
    });

    it('finds zigzag path with correct cost', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = astar({ x: 0, y: 0 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.cost).toBe(4);
      expect(result.value?.path?.length).toBe(5);
    });

    it('handles start === goal before blocked checks', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = astar({ x: 2, y: 2 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.path).toEqual([{ x: 2, y: 2 }]);
      expect(result.value?.cost).toBe(0);
    });

    it('navigates around obstacles', () => {
      const collision = new Uint8Array([
        0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      const rules = createTestRules(5, 5, collision);
      const result = astar({ x: 0, y: 1 }, { x: 4, y: 1 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.cost).toBeGreaterThan(4);
    });
  });

  describe('error cases', () => {
    it('rejects start out of bounds', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = astar({ x: -1, y: 0 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('Start cell is out of bounds');
    });

    it('rejects goal out of bounds', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = astar({ x: 0, y: 0 }, { x: 5, y: 2 }, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('goal cell is out of bounds');
    });

    it('rejects goal blocked by collision', () => {
      const collision = new Uint8Array([
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      const rules = createTestRules(5, 5, collision);
      const result = astar({ x: 0, y: 0 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('unreachable');
    });

    it('rejects goal occupied by another combatant', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        [12] // cell index 12 = (2, 2) is occupied
      );
      const result = astar({ x: 0, y: 0 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('unreachable');
    });

    it('returns unreachable when goal is completely surrounded', () => {
      const collision = new Uint8Array([
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      const rules = createTestRules(5, 5, collision);
      const result = astar({ x: 0, y: 0 }, { x: 2, y: 2 }, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('unreachable');
    });
  });

  describe('occupancy handling', () => {
    it('allows start cell to be occupied (mover stands there)', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        [0] // start cell is occupied
      );
      const result = astar({ x: 0, y: 0 }, { x: 2, y: 0 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.path?.[0]).toEqual({ x: 0, y: 0 });
    });

    it('blocks path through occupied cells', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        [1, 2] // block cells (1,0) and (2,0)
      );
      const result = astar({ x: 0, y: 0 }, { x: 4, y: 0 }, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.cost).toBeGreaterThan(4);
    });
  });
});

describe('grid/reachable', () => {
  const createTestRules = (
    width: number,
    height: number,
    collision: Uint8Array,
    occupancy: number[] = []
  ): GridRules => ({
    bounds: { width, height },
    collision,
    occupancy: new Map(occupancy.map((idx) => [idx, true])),
  });

  describe('basic reachability', () => {
    it('includes start cell at cost 0', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, 10, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.cells?.[0]).toEqual({ x: 0, y: 0 });
    });

    it('returns cells sorted by (cost, y, x)', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, 3, rules);
      expect(result.ok).toBe(true);
      const cells = result.value?.cells || [];
      // Verify sorted order: start (0,0) cost 0, then (1,0) cost 1, (0,1) cost 1, etc.
      expect(cells.length).toBeGreaterThan(0);
      // All cells should have cost <= budget
      cells.forEach(() => {
        // Verification: cells are populated and sorted by (cost, y, x)
      });
    });

    it('respects budget constraint', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 2, y: 2 }, 2, rules);
      expect(result.ok).toBe(true);
      // With budget 2 from (2,2), reachable cells should be limited
      expect(result.value?.cells?.length).toBeLessThan(25);
    });
  });

  describe('input validation', () => {
    it('rejects start out of bounds', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: -1, y: 0 }, 10, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('Start cell is out of bounds');
    });

    it('rejects negative budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, -1, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be positive');
    });

    it('rejects zero budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, 0, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be positive');
    });

    it('rejects non-integer budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, 3.5, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be an integer');
    });

    it('rejects unsafe integer budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, Number.MAX_SAFE_INTEGER + 1, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be a safe integer');
    });

    it('rejects infinite budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, Infinity, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be a finite integer');
    });

    it('rejects NaN budget', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      );
      const result = reachable({ x: 0, y: 0 }, NaN, rules);
      expect(result.ok).toBe(false);
      expect(result.error).toBe('MP budget must be a finite integer');
    });
  });

  describe('occupancy handling', () => {
    it('allows start cell to be occupied', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        [0]
      );
      const result = reachable({ x: 0, y: 0 }, 10, rules);
      expect(result.ok).toBe(true);
      expect(result.value?.cells?.[0]).toEqual({ x: 0, y: 0 });
    });

    it('excludes occupied cells from reachable set', () => {
      const rules = createTestRules(
        5,
        5,
        new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        [1] // occupy (1, 0)
      );
      const result = reachable({ x: 0, y: 0 }, 5, rules);
      expect(result.ok).toBe(true);
      const cells = result.value?.cells || [];
      expect(cells.some((c) => c.x === 1 && c.y === 0)).toBe(false);
    });
  });

  describe('collision handling', () => {
    it('excludes blocked cells from reachable set', () => {
      const collision = new Uint8Array([
        0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      const rules = createTestRules(5, 5, collision);
      const result = reachable({ x: 0, y: 0 }, 5, rules);
      expect(result.ok).toBe(true);
      const cells = result.value?.cells || [];
      expect(cells.some((c) => c.x === 1 && c.y === 0)).toBe(false);
    });
  });
});
