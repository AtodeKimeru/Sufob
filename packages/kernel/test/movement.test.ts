import { describe, it, expect } from 'vitest';
import {
  computeMovementRange,
  spendMpToMove,
  type GridRules,
  type GridBounds,
  type Character,
  type CharacterName,
} from '../src/index';

/**
 * Helper to create a GridRules with a collision/occupancy map
 */
function createGridRules(
  width: number,
  height: number,
  collision: Array<{ x: number; y: number }> = [],
  occupancy: Array<{ x: number; y: number }> = []
): GridRules {
  const bounds: GridBounds = { width, height };
  const collisionArray = new Uint8Array(width * height);

  // Mark collision cells
  for (const cell of collision) {
    const idx = cell.y * width + cell.x;
    collisionArray[idx] = 1;
  }

  // Mark occupancy cells
  const occupancyMap = new Map<number, boolean>();
  for (const cell of occupancy) {
    const idx = cell.y * width + cell.x;
    occupancyMap.set(idx, true);
  }

  return {
    bounds,
    collision: collisionArray,
    occupancy: occupancyMap,
  };
}

describe('movement/computeMovementRange', () => {
  it('range-valid-5x5-budget-3: Valid range within budget', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: 2, y: 2 }, 3, gridRules);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.startCell).toEqual({ x: 2, y: 2 });
      expect(result.value.mpBudget).toBe(3);
      expect(result.value.totalReachable).toBe(21);

      // Check that all expected cells are present
      const cells = result.value.reachableCells;
      expect(cells).toContainEqual({ x: 2, y: 2, cost: 0 });
      expect(cells).toContainEqual({ x: 2, y: 1, cost: 1 });
      expect(cells).toContainEqual({ x: 3, y: 2, cost: 1 });
      expect(cells).toContainEqual({ x: 2, y: 3, cost: 1 });
      expect(cells).toContainEqual({ x: 1, y: 2, cost: 1 });

      // Verify sorting by (cost, y, x)
      for (let i = 1; i < cells.length; i++) {
        const prev = cells[i - 1];
        const curr = cells[i];
        const isValidOrder =
          prev !== undefined &&
          curr !== undefined &&
          (curr.cost > prev.cost ||
            (curr.cost === prev.cost && curr.y > prev.y) ||
            (curr.cost === prev.cost && curr.y === prev.y && curr.x > prev.x));
        expect(isValidOrder).toBe(true);
      }
    }
  });

  it('range-negative-budget-error: Invalid budget rejected: negative', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: 2, y: 2 }, -1, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be positive');
    }
  });

  it('range-non-integer-budget-error: Invalid budget rejected: non-integer', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: 2, y: 2 }, 2.5, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be an integer');
    }
  });

  it('range-unsafe-integer-budget-error: Invalid budget rejected: unsafe integer', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: 2, y: 2 }, 9007199254740992, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be a safe integer');
    }
  });

  it('range-nan-budget-error: Invalid budget rejected: NaN', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: 2, y: 2 }, NaN, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be a finite integer');
    }
  });

  it('range-start-out-of-bounds-error: Start cell out of bounds', () => {
    const gridRules = createGridRules(5, 5);
    const result = computeMovementRange({ x: -1, y: 0 }, 3, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('Start cell is out of bounds');
    }
  });
});

describe('movement/spendMpToMove', () => {
  const baseCharacterFields = {
    templateId: undefined as string | undefined,
    team: 'A' as 'A' | 'B',
    isPlayer: true,
    currentAp: 6,
    currentWp: 4,
    spellXp: {} as Record<string, number>,
    position: { x: 0, y: 0 },
  };

  const createCharacter = (currentMp: number): Character => ({
    id: 'char-1',
    name: 'TestChar' as CharacterName,
    level: 1,
    experience: 0,
    attack: 10,
    defense: 5,
    speed: 10,
    vitality: 10,
    maxHp: 100,
    currentHp: 100,
    maxMp: 3,
    currentMp,
    availableStatPoints: 0,
    spells: [],
    equipment: {},
    inventory: [],
    ...baseCharacterFields,
  });

  it('spend-valid-move-succeeds: Valid move succeeds', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 2, y: 4 }, 3, gridRules);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.character.currentMp).toBe(2);
      expect(result.value.position).toEqual({ x: 2, y: 4 });
      expect(result.value.mpSpent).toBe(1);
      expect(result.value.remainingMp).toBe(2);
      expect(result.value.path).toEqual([
        { x: 2, y: 3 },
        { x: 2, y: 4 },
      ]);
    }
  });

  it('spend-move-to-start-cell-costs-zero: Move to start cell costs zero', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 2, y: 3 }, 3, gridRules);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.character.currentMp).toBe(3);
      expect(result.value.position).toEqual({ x: 2, y: 3 });
      expect(result.value.mpSpent).toBe(0);
      expect(result.value.remainingMp).toBe(3);
      expect(result.value.path).toEqual([{ x: 2, y: 3 }]);
    }
  });

  it('spend-insufficient-mp: Insufficient MP', () => {
    const character = createCharacter(1);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 2 }, { x: 2, y: 4 }, 3, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('Insufficient MP to reach target cell');
    }
  });

  it('spend-target-blocked: Target blocked', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5, [{ x: 3, y: 3 }]);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 3, y: 3 }, 3, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('Target cell is blocked');
    }
  });

  it('spend-target-occupied: Target occupied excluded from reachable set', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5, [], [{ x: 2, y: 4 }]);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 2, y: 4 }, 3, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('Target cell is occupied');
    }
  });

  it('spend-immutable-input-character: Immutable input character', () => {
    const character = createCharacter(2);
    const originalCurrentMp = character.currentMp;
    const gridRules = createGridRules(5, 5);

    const result = spendMpToMove(character, { x: 1, y: 1 }, { x: 1, y: 2 }, 2, gridRules);

    // Input character should not be mutated
    expect(character.currentMp).toBe(originalCurrentMp);

    if (result.ok) {
      // Returned character is a new instance
      expect(result.value.character).not.toBe(character);
      expect(result.value.character.currentMp).toBe(1);
    }
  });

  it('spend-invalid-budget-negative: Input validation on invalid budget: negative', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 2, y: 4 }, -1, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be positive');
    }
  });

  it('spend-invalid-budget-non-integer: Input validation on invalid budget: non-integer', () => {
    const character = createCharacter(3);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 3 }, { x: 2, y: 4 }, 2.7, gridRules);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('MP budget must be an integer');
    }
  });

  it('spend-multiple-step-path: Multiple step path costs correctly', () => {
    const character = createCharacter(5);
    const gridRules = createGridRules(5, 5);
    const result = spendMpToMove(character, { x: 2, y: 2 }, { x: 4, y: 2 }, 5, gridRules);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.character.currentMp).toBe(3);
      expect(result.value.position).toEqual({ x: 4, y: 2 });
      expect(result.value.mpSpent).toBe(2);
      expect(result.value.remainingMp).toBe(3);
      expect(result.value.path).toEqual([
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
      ]);
    }
  });
});
