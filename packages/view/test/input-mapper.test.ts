import type { Cell } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { createOrthogonalProjection } from '../src/projection';
import { END_TURN_KEYS, mapKey, mapPointer } from '../src/input/InputMapper';
import type { InputContext, OccupantLookup } from '../src/input/InputMapper';

const projection = createOrthogonalProjection({
  originX: 0,
  originY: 0,
  tileSize: 64,
  width: 6,
  height: 6,
});

const ENEMY_CELL: Cell = { x: 4, y: 3 };
const PLAYER_CELL: Cell = { x: 1, y: 2 };

const occupants: ReadonlyMap<string, { readonly id: string; readonly living: boolean }> = new Map([
  [`${ENEMY_CELL.x},${ENEMY_CELL.y}`, { id: 'enemy-1', living: true }],
  [`${PLAYER_CELL.x},${PLAYER_CELL.y}`, { id: 'player-1', living: true }],
  ['0,0', { id: 'enemy-2', living: false }],
]);

const occupantAt: OccupantLookup = (cell) => occupants.get(`${cell.x},${cell.y}`);

function makeContext(selectedSpellId: string | null = null): InputContext {
  return {
    projection,
    playerId: 'player-1',
    selectedSpellId,
    occupantAt,
    reachableCells: new Set(),
    activeCell: PLAYER_CELL,
    currentMp: 3,
    movementMode: 'idle',
    previewTarget: null,
    previewPath: [],
  };
}

/** Centre of a cell in canvas pixels. */
function centreOf(cell: Cell): { readonly x: number; readonly y: number } {
  const origin = projection.gridToScreen(cell);
  return { x: origin.x + 32, y: origin.y + 32 };
}

describe('mapPointer', () => {
  it('picks the cell that contains the pixel', () => {
    const point = centreOf({ x: 2, y: 3 });

    const mapping = mapPointer(point.x, point.y, makeContext());

    expect(mapping?.cell).toEqual({ x: 2, y: 3 });
    expect(mapping?.cell).toEqual(projection.screenToGrid(point.x, point.y));
  });

  it('ignores a pixel outside the board', () => {
    expect(mapPointer(-1, 10, makeContext('spell-strike'))).toBeNull();
    expect(mapPointer(6 * 64, 10, makeContext('spell-strike'))).toBeNull();
  });

  it('returns a cast command for a selected spell and a living enemy cell', () => {
    const point = centreOf(ENEMY_CELL);

    const mapping = mapPointer(point.x, point.y, makeContext('spell-strike'));

    expect(mapping?.command).toEqual({
      kind: 'castSpell',
      spellId: 'spell-strike',
      targetId: 'enemy-1',
    });
  });

  it('returns no command when no spell is selected', () => {
    const point = centreOf(ENEMY_CELL);

    const mapping = mapPointer(point.x, point.y, makeContext(null));

    expect(mapping?.cell).toEqual(ENEMY_CELL);
    expect(mapping?.command).toBeNull();
  });

  it('returns no command for an empty cell', () => {
    const point = centreOf({ x: 5, y: 5 });

    const mapping = mapPointer(point.x, point.y, makeContext('spell-strike'));

    expect(mapping?.cell).toEqual({ x: 5, y: 5 });
    expect(mapping?.command).toBeNull();
  });

  it('returns no command for the player cell', () => {
    const point = centreOf(PLAYER_CELL);

    expect(mapPointer(point.x, point.y, makeContext('spell-strike'))?.command).toBeNull();
  });

  it('returns no command for a defeated occupant', () => {
    const point = centreOf({ x: 0, y: 0 });

    expect(mapPointer(point.x, point.y, makeContext('spell-strike'))?.command).toBeNull();
  });
});

describe('mapKey', () => {
  it('maps every end-turn key to an end-turn command', () => {
    for (const key of END_TURN_KEYS) {
      expect(mapKey(key, makeContext())).toEqual({ kind: 'endTurn' });
    }
  });

  it('maps an unknown key to no command', () => {
    expect(mapKey('q', makeContext())).toBeNull();
  });
});
