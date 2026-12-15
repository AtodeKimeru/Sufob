import { describe, expect, it } from 'vitest';
import { type Cell, cellInBounds, cellIndex, type GridBounds } from '../src/index';
import type { Exit, MapClass, MapRules } from '../src/map/types';

const fixture = await import('../../../fixtures/grid/board.json', {
  with: { type: 'json' },
});

describe('Grid primitives (cellInBounds, cellIndex) (fixture cases)', () => {
  for (const c of fixture.default.cases) {
    it(c.id, () => {
      const bounds: GridBounds = c.input.bounds;
      const cell: Cell = c.input.cell;

      const expected = c.expected as { cellInBounds: boolean; cellIndex: number | null };

      expect(cellInBounds(cell, bounds)).toBe(expected.cellInBounds);
      // `null` means not applicable (D4): cellIndex is unchecked and must not be
      // called on an out-of-bounds cell.
      if (typeof expected.cellIndex === 'number') {
        expect(cellIndex(cell, bounds)).toBe(expected.cellIndex);
      }
    });
  }
});

describe('MapRules type (compile-time only)', () => {
  it('MapClass is "combat" | "overworld"', () => {
    const mc: MapClass = 'combat';
    expect(mc).toBe('combat');
  });

  it('MapRules carries combat mapClass and dimensions', () => {
    const rules: MapRules = {
      mapId: 'map-01',
      mapClass: 'combat',
      width: 10,
      height: 10,
      collision: new Uint8Array(100),
      blocksLoS: new Uint8Array(100),
      exits: [],
      teamASpawns: [],
      teamBSpawns: [],
      mobGroupAnchors: [],
    };
    expect(rules.mapClass).toBe('combat');
    expect(rules.width).toBe(10);
    expect(rules.height).toBe(10);
  });

  it('MapRules exits and spawns are typed with Cell', () => {
    const exit: Exit = { trigger: { x: 0, y: 0 }, targetMapId: 'map-2', entry: { x: 1, y: 1 } };
    const rules: MapRules = {
      mapId: 'map-01',
      mapClass: 'combat',
      width: 3,
      height: 3,
      collision: new Uint8Array(9),
      blocksLoS: new Uint8Array(9),
      exits: [exit],
      teamASpawns: [{ x: 2, y: 0 }],
      teamBSpawns: [],
      mobGroupAnchors: [],
    };
    expect(rules.exits[0]?.entry).toEqual({ x: 1, y: 1 });
    expect(rules.teamASpawns).toEqual([{ x: 2, y: 0 }]);

    const missingEntry: MapRules = {
      ...rules,
      // @ts-expect-error an exits entry without `entry` must not compile
      exits: [{ trigger: { x: 0, y: 0 }, targetMapId: 'map-2' }],
    };
    expect(missingEntry.exits).toHaveLength(1);
  });
});
