import type { Cell, GridBounds } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { createOrthogonalProjection } from '../src/projection';
import { mapPointer } from '../src/input/InputMapper';
import type { InputContext, OccupantLookup } from '../src/input/InputMapper';
import { astar, reachable } from '@sufob/kernel';

// Test setup: 6x6 board with player at (1,2), enemy at (4,3)
// collision at (2,2) - pillar in the middle
const projection = createOrthogonalProjection({
  originX: 0,
  originY: 0,
  tileSize: 64,
  width: 6,
  height: 6,
});

const PLAYER_CELL: Cell = { x: 1, y: 2 };
const ENEMY_CELL: Cell = { x: 4, y: 3 };

const collision = new Uint8Array(6 * 6);
collision[2 * 6 + 2] = 1; // (2,2) blocked

const occupants: ReadonlyMap<string, { readonly id: string; readonly living: boolean }> = new Map([
  [`${ENEMY_CELL.x},${ENEMY_CELL.y}`, { id: 'enemy-1', living: true }],
  [`${PLAYER_CELL.x},${PLAYER_CELL.y}`, { id: 'player-1', living: true }],
]);

const occupantAt: OccupantLookup = (cell) => occupants.get(`${cell.x},${cell.y}`);

function makeGridRules(_activeCell: Cell): GridBounds {
  return { width: 6, height: 6 };
}

/** Centre of a cell in canvas pixels. */
function centreOf(cell: Cell): { readonly x: number; readonly y: number } {
  const origin = projection.gridToScreen(cell);
  return { x: origin.x + 32, y: origin.y + 32 };
}

describe('InputMapper movement - two-click mode', () => {
  it('first click on reachable cell → preview mode entered (command null)', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });

    expect(reachableResult.ok).toBe(true);
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // (1,3) should be reachable (one step south from player)
    const targetCell: Cell = { x: 1, y: 3 };
    expect(reachableCells.has(`${targetCell.x},${targetCell.y}`)).toBe(true);

    const point = centreOf(targetCell);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'idle',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(targetCell);
    expect(mapping!.command).toBeNull();
  });

  it('second click on same target → emit move with previewPath', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const previewTarget: Cell = { x: 1, y: 3 };
    const astarResult = astar(activeCell, previewTarget, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const previewPath = astarResult.value!.path.slice(1);

    const point = centreOf(previewTarget);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'preview',
      previewTarget,
      previewPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(previewTarget);
    const cmd = mapping!.command;
    expect(cmd).not.toBeNull();
    if (cmd !== null && cmd.kind === 'move') {
      expect(cmd.path).toEqual(previewPath);
    } else {
      throw new Error('Expected move command');
    }
  });

  it('click elsewhere (not previewTarget) → cancel preview or new preview', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const previewTarget: Cell = { x: 1, y: 3 };
    const astarResult = astar(activeCell, previewTarget, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const previewPath = astarResult.value!.path.slice(1);

    // Click on a different reachable cell
    const otherTarget: Cell = { x: 2, y: 1 };
    const point = centreOf(otherTarget);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'preview',
      previewTarget,
      previewPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(otherTarget);
    expect(mapping!.command).toBeNull();
  });

  it('second click on target with an empty previewPath → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const previewTarget: Cell = { x: 1, y: 3 };
    expect(reachableCells.has('1,3')).toBe(true);

    const point = centreOf(previewTarget);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'preview',
      previewTarget,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(previewTarget);
    expect(mapping!.command).toBeNull();
  });

  it('second click on an unreachable previewTarget → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const previewTarget: Cell = { x: 4, y: 0 };
    expect(reachableCells.has('4,0')).toBe(false);
    // Contiguous path ending at the unreachable target (length 5 > currentMp too).
    const previewPath: Cell[] = [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 0 },
    ];

    const point = centreOf(previewTarget);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'preview',
      previewTarget,
      previewPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(previewTarget);
    expect(mapping!.command).toBeNull();
  });
});

describe('InputMapper movement - click-drag mode', () => {
  it('release → validate contiguous path in reachableCells, emit move with dragged path', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // Simulate dragging from active cell through (1,3) to (1,4)
    const draggedPath: Cell[] = [
      { x: 1, y: 3 }, // first step from active
      { x: 1, y: 4 }, // second step
    ];

    // All cells should be in reachableCells
    for (const cell of draggedPath) {
      expect(reachableCells.has(`${cell.x},${cell.y}`)).toBe(true);
    }

    const lastCell = draggedPath[draggedPath.length - 1]!;
    const point = centreOf(lastCell); // Release on last cell

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: draggedPath, // The dragged path is passed as previewPath
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(lastCell);
    const cmd = mapping!.command;
    expect(cmd).not.toBeNull();
    if (cmd !== null && cmd.kind === 'move') {
      expect(cmd.path).toEqual(draggedPath);
    } else {
      throw new Error('Expected move command');
    }
  });

  it('release with invalid path (gap) → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // Dragged path with a gap: (1,3) -> (1,5) skipping (1,4)
    const invalidDraggedPath: Cell[] = [
      { x: 1, y: 3 },
      { x: 1, y: 5 },
    ];

    const point = centreOf(invalidDraggedPath[invalidDraggedPath.length - 1]!);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: invalidDraggedPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(invalidDraggedPath[invalidDraggedPath.length - 1]);
    expect(mapping!.command).toBeNull();
  });

  it('release with a contiguous reachable path longer than currentMp → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // Contiguous from (1,2), every cell reachable, but length 4 > currentMp 3.
    const draggedPath: Cell[] = [
      { x: 1, y: 3 },
      { x: 0, y: 3 },
      { x: 0, y: 4 },
      { x: 1, y: 4 },
    ];
    for (const cell of draggedPath) {
      expect(reachableCells.has(`${cell.x},${cell.y}`)).toBe(true);
    }

    const point = centreOf(draggedPath[draggedPath.length - 1]!);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: draggedPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(draggedPath[draggedPath.length - 1]);
    expect(mapping!.command).toBeNull();
  });

  it('release with cell outside reachableCells → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // (4,0) is outside MP=3 range (distance 5 from player at 1,2)
    const invalidDraggedPath: Cell[] = [{ x: 1, y: 5 }];

    const point = centreOf(invalidDraggedPath[0]!);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: invalidDraggedPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.command).toBeNull();
  });

  it('release with an empty dragged path → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const releaseCell: Cell = { x: 2, y: 1 };
    const point = centreOf(releaseCell);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(releaseCell);
    expect(mapping!.command).toBeNull();
  });

  it('release with a first step not adjacent to the active cell → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // (1,4) is reachable from (1,2) within 3 MP but is not adjacent to the active cell.
    const draggedPath: Cell[] = [{ x: 1, y: 4 }];
    expect(reachableCells.has('1,4')).toBe(true);

    const point = centreOf(draggedPath[0]!);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: draggedPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(draggedPath[0]);
    expect(mapping!.command).toBeNull();
  });

  it('release with a contiguous path whose last cell is outside reachableCells → command null', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // Contiguous from (1,2), but the last cell is Manhattan distance 4 away (budget is 3).
    const draggedPath: Cell[] = [
      { x: 1, y: 3 },
      { x: 0, y: 3 },
      { x: 0, y: 4 },
      { x: 0, y: 5 },
    ];
    expect(reachableCells.has('1,3')).toBe(true);
    expect(reachableCells.has('0,3')).toBe(true);
    expect(reachableCells.has('0,4')).toBe(true);
    expect(reachableCells.has('0,5')).toBe(false);

    const point = centreOf(draggedPath[draggedPath.length - 1]!);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'dragging',
      previewTarget: null,
      previewPath: draggedPath,
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(draggedPath[draggedPath.length - 1]);
    expect(mapping!.command).toBeNull();
  });
});

describe('InputMapper movement - edge cases', () => {
  it('click on unreachable cell → no preview, no command', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    // (4,0) is outside MP=3 range (distance 5 from player at 1,2)
    const unreachableCell: Cell = { x: 4, y: 0 };
    expect(reachableCells.has(`${unreachableCell.x},${unreachableCell.y}`)).toBe(false);

    const point = centreOf(unreachableCell);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'idle',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(unreachableCell);
    expect(mapping!.command).toBeNull();
  });

  it('click on own cell → no command (may start drag)', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const point = centreOf(activeCell);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: null,
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'idle',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(activeCell);
    expect(mapping!.command).toBeNull();
  });

  it('spell selected + click living enemy → castSpell', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const point = centreOf(ENEMY_CELL);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: 'spell-strike',
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'idle',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(ENEMY_CELL);
    const cmd = mapping!.command;
    expect(cmd).not.toBeNull();
    if (cmd !== null && cmd.kind === 'castSpell') {
      expect(cmd.spellId).toBe('spell-strike');
      expect(cmd.targetId).toBe('enemy-1');
    } else {
      throw new Error('Expected castSpell command');
    }
  });

  it('spell selected + click empty cell → no command', () => {
    const activeCell = PLAYER_CELL;
    const rules = makeGridRules(activeCell);
    const reachableResult = reachable(activeCell, 3, {
      bounds: rules,
      collision,
      occupancy: new Map([[ENEMY_CELL.y * 6 + ENEMY_CELL.x, true]]),
    });
    const reachableCells = new Set(reachableResult.value!.cells.map((c) => `${c.x},${c.y}`));

    const emptyCell: Cell = { x: 3, y: 3 };
    expect(occupantAt(emptyCell)).toBeUndefined();

    const point = centreOf(emptyCell);

    const ctx: InputContext = {
      projection,
      playerId: 'player-1',
      selectedSpellId: 'spell-strike',
      occupantAt,
      reachableCells,
      activeCell,
      currentMp: 3,
      movementMode: 'idle',
      previewTarget: null,
      previewPath: [],
    };

    const mapping = mapPointer(point.x, point.y, ctx);

    expect(mapping).not.toBeNull();
    expect(mapping!.cell).toEqual(emptyCell);
    expect(mapping!.command).toBeNull();
  });
});
