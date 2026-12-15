import { describe, expect, it } from 'vitest';
import type { Cell } from '../src/grid/cell';
import type { Exit, MapClass, MapRules } from '../src/map/types';
import { parseTiledMap, createMapRegistry } from '../src/map/tiled';

const tiledFixture = await import('../../../fixtures/grid/tiled-contract.json', {
  with: { type: 'json' },
});
const registryFixture = await import('../../../fixtures/grid/registry.json', {
  with: { type: 'json' },
});

type TiledExpected = {
  ok: boolean;
  mapId?: string;
  mapClass?: MapClass;
  width?: number;
  height?: number;
  exits?: Array<{ trigger: Cell; targetMapId: string; entry: Cell }>;
  teamASpawns?: Cell[];
  teamBSpawns?: Cell[];
  collision?: number[];
  error?: { code: string };
};

type RegistryMapInput = {
  mapId: string;
  mapClass?: MapClass;
  width: number;
  height: number;
  collision: { length: number; blocked: number[] };
  exits: Array<{
    cell?: Cell;
    trigger?: Cell;
    targetMapId: string;
    entry?: Cell;
    targetCell?: Cell;
  }>;
};

type RegistryExpected = {
  ok: boolean;
  mapIds?: string[];
  error?: { code: string; mapId?: string; targetMapId?: string; cell?: Cell };
};

function buildCollision(spec: { length: number; blocked: number[] }): Uint8Array {
  const collision = new Uint8Array(spec.length);
  for (const index of spec.blocked) {
    collision[index] = 1;
  }
  return collision;
}

function mapRulesFromFixture(input: RegistryMapInput): MapRules {
  return {
    mapId: input.mapId,
    mapClass: input.mapClass ?? 'combat',
    width: input.width,
    height: input.height,
    collision: buildCollision(input.collision),
    blocksLoS: new Uint8Array(input.collision.length),
    exits: input.exits.map((e) => ({
      trigger: (e.trigger ?? e.cell)!,
      targetMapId: e.targetMapId,
      entry: (e.entry ?? e.targetCell)!,
    })),
    teamASpawns: [],
    teamBSpawns: [],
    mobGroupAnchors: [],
  };
}

describe('parseTiledMap — fixture cases (tiled-contract.json)', () => {
  for (const c of tiledFixture.default.cases) {
    it(c.id, () => {
      const raw = 'raw' in c.input ? c.input.raw : c.input;
      const result = parseTiledMap(raw);
      const expected = c.expected as TiledExpected;

      expect(result.ok).toBe(expected.ok);
      if (result.ok) {
        if (expected.mapId !== undefined) {
          expect(result.value.mapId).toBe(expected.mapId);
        }
        if (expected.mapClass !== undefined) {
          expect(result.value.mapClass).toBe(expected.mapClass);
        }
        if (expected.width !== undefined) {
          expect(result.value.width).toBe(expected.width);
        }
        if (expected.height !== undefined) {
          expect(result.value.height).toBe(expected.height);
        }
        if (expected.exits !== undefined) {
          expect(
            result.value.exits.map((e: Exit) => {
              const anyE = e as unknown as Record<string, unknown>;
              return {
                trigger: e.trigger,
                targetMapId: e.targetMapId,
                targetCell: anyE['targetCell'] ?? e.entry,
              };
            })
          ).toEqual(
            expected.exits.map((e: Record<string, unknown>) => {
              return {
                trigger: e['trigger'],
                targetMapId: e['targetMapId'],
                targetCell: e['targetCell'] ?? e['entry'],
              };
            })
          );
        }
        if (expected.teamASpawns !== undefined) {
          expect(result.value.teamASpawns).toEqual(expected.teamASpawns);
        }
        if (expected.teamBSpawns !== undefined) {
          expect(result.value.teamBSpawns).toEqual(expected.teamBSpawns);
        }
        if (expected.collision !== undefined) {
          expect(Array.from(result.value.collision)).toEqual(expected.collision);
        }
      } else {
        expect(result.error.code).toBe(expected.error?.code);
      }
    });
  }
});

describe('createMapRegistry — fixture cases (registry.json)', () => {
  for (const c of registryFixture.default.cases) {
    it(c.id, () => {
      const maps = c.input.maps as RegistryMapInput[];
      const mapRules: MapRules[] = maps.map(mapRulesFromFixture);
      const result = createMapRegistry(mapRules);
      const expected = c.expected as RegistryExpected;

      expect(result.ok).toBe(expected.ok);
      if (result.ok) {
        if (expected.mapIds !== undefined) {
          expect(Array.from(result.value.list())).toEqual(expected.mapIds);
          for (const mapId of expected.mapIds) {
            expect(result.value.has(mapId)).toBe(true);
            expect(result.value.get(mapId)?.mapId).toBe(mapId);
          }
        }
      } else {
        expect(result.error.code).toBe(expected.error?.code);
        if (expected.error?.mapId !== undefined) {
          expect(result.error.mapId).toBe(expected.error.mapId);
        }
        if (expected.error?.targetMapId !== undefined) {
          expect(result.error.targetMapId).toBe(expected.error.targetMapId);
        }
        if (expected.error?.cell !== undefined) {
          expect(result.error.cell).toEqual(expected.error.cell);
        }
      }
    });
  }
});
