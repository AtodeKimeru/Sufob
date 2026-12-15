import { describe, expect, it } from 'vitest';
import type { Cell } from '../src/grid/cell';
import type { MapClass, MapRules } from '../src/map/types';
import {
  type BoardCreationError,
  type CombatBoard,
  type CombatantOnBoard,
  combatantAt,
  combatantsOnBoard,
  createCombatBoard,
  type PlacementError,
  placeCombatant,
} from '../src/grid/board';

const creationFixture = await import('../../../fixtures/grid/board-creation.json', {
  with: { type: 'json' },
});
const placementFixture = await import('../../../fixtures/grid/placement.json', {
  with: { type: 'json' },
});
const occupancyFixture = await import('../../../fixtures/grid/occupancy.json', {
  with: { type: 'json' },
});

type CollisionSpec = { length: number; blocked: number[] };
type MapSpec = { width: number; height: number; blocked: number[] };
type CellExpectation = { cell: Cell; id: string | null };
type BoardKind = 'known' | 'unknown';

function buildCollision(spec: CollisionSpec): Uint8Array {
  const collision = new Uint8Array(spec.length);
  for (const index of spec.blocked) {
    collision[index] = 1;
  }
  return collision;
}

function buildMapRules(
  mapId: string,
  mapClass: MapClass,
  width: number,
  height: number,
  collision: CollisionSpec
): MapRules {
  return {
    mapId,
    mapClass,
    width,
    height,
    collision: buildCollision(collision),
    blocksLoS: new Uint8Array(collision.length),
    exits: [],
    teamASpawns: [],
    teamBSpawns: [],
    mobGroupAnchors: [],
  };
}

function buildBoard(map: MapSpec, setup: CombatantOnBoard[]): CombatBoard {
  const rules = buildMapRules('fixture-map', 'combat', map.width, map.height, {
    length: map.width * map.height,
    blocked: map.blocked,
  });
  const created = createCombatBoard(rules);
  if (!created.ok) {
    throw new Error('fixture map must produce a valid board');
  }
  let board = created.value;
  for (const placement of setup) {
    const placed = placeCombatant(board, placement.id, placement.cell);
    if (!placed.ok) {
      throw new Error(`fixture setup placement failed for ${placement.id}`);
    }
    board = placed.value;
  }
  return board;
}

/**
 * Boards the queries are run against. A `known` board is the real board. An
 * `unknown` board is checked as two copies the kernel never produced: a
 * `{ bounds, mapId }` literal and a `structuredClone` of the real board.
 */
function targetBoards(board: CombatBoard, kind: BoardKind): CombatBoard[] {
  if (kind === 'known') {
    return [board];
  }
  const literalClone: CombatBoard = { bounds: board.bounds, mapId: board.mapId };
  return [literalClone, structuredClone(board)];
}

function expectCells(board: CombatBoard, expectations: CellExpectation[]): void {
  for (const expectation of expectations) {
    const actual = combatantAt(board, expectation.cell);
    if (expectation.id === null) {
      expect(actual).toBeUndefined();
    } else {
      expect(actual).toBe(expectation.id);
    }
  }
}

describe('Board creation — createCombatBoard (fixture cases)', () => {
  for (const c of creationFixture.default.cases) {
    it(c.id, () => {
      const input = c.input;
      const rules = buildMapRules(
        input.mapId,
        input.mapClass as MapClass,
        input.width,
        input.height,
        input.collision
      );
      const collisionBefore = Array.from(rules.collision);
      const snapshotBefore = {
        mapId: rules.mapId,
        mapClass: rules.mapClass,
        width: rules.width,
        height: rules.height,
        collisionRef: rules.collision,
      };

      const result = createCombatBoard(rules);
      const expected = c.expected as {
        ok: boolean;
        bounds?: { width: number; height: number };
        mapId?: string;
        error?: BoardCreationError;
      };

      expect(result.ok).toBe(expected.ok);
      if (result.ok) {
        expect(result.value.bounds).toEqual(expected.bounds);
        expect(result.value.mapId).toBe(expected.mapId);
      } else {
        expect(result.error).toBe(expected.error);
      }

      expect(rules.mapId).toBe(snapshotBefore.mapId);
      expect(rules.mapClass).toBe(snapshotBefore.mapClass);
      expect(rules.width).toBe(snapshotBefore.width);
      expect(rules.height).toBe(snapshotBefore.height);
      expect(rules.collision).toBe(snapshotBefore.collisionRef);
      expect(Array.from(rules.collision)).toEqual(collisionBefore);
    });
  }
});

describe('Validated placement — placeCombatant (fixture cases)', () => {
  for (const c of placementFixture.default.cases) {
    it(c.id, () => {
      const board = buildBoard(c.input.map, c.input.setup);
      const onBoardBefore = combatantsOnBoard(board);
      const expected = c.expected as {
        ok: boolean;
        error?: PlacementError;
        resultAt?: CellExpectation[];
        originalAt: CellExpectation[];
      };
      const kind = ((c.input as { boardKind?: BoardKind }).boardKind ?? 'known') as BoardKind;

      for (const target of targetBoards(board, kind)) {
        const result = placeCombatant(target, c.input.place.id, c.input.place.cell);

        expect(result.ok).toBe(expected.ok);
        if (result.ok) {
          expect(result.value).not.toBe(target);
          expectCells(result.value, expected.resultAt ?? []);
        } else {
          expect(result.error).toBe(expected.error);
        }
      }

      // The real board is never modified, whether placement succeeds or fails.
      expectCells(board, expected.originalAt);
      expect(combatantsOnBoard(board)).toEqual(onBoardBefore);
    });
  }
});

describe('Occupancy queries — combatantAt, combatantsOnBoard (fixture cases)', () => {
  for (const c of occupancyFixture.default.cases) {
    it(c.id, () => {
      const board = buildBoard(c.input.map, c.input.setup);
      const expected = c.expected as { at: CellExpectation[]; onBoard: CombatantOnBoard[] };
      const kind = ((c.input as { boardKind?: BoardKind }).boardKind ?? 'known') as BoardKind;

      for (const target of targetBoards(board, kind)) {
        expectCells(target, expected.at);

        const first = combatantsOnBoard(target);
        const second = combatantsOnBoard(target);
        expect(first).toEqual(expected.onBoard);
        expect(second).toEqual(first);
      }
    });
  }
});
