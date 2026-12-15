import { describe, expect, it } from 'vitest';
import { hasLineOfSight, hasLoSTrace, type CornerPolicy, type LoSResult } from '../src/index';
import type { MapRules } from '../src/map/types';

const fixture = await import('../../../fixtures/combat/supercover-corner.json', {
  with: { type: 'json' },
});

type LoSFixtureInput = {
  map: { width: number; height: number; blockedLoS: number[] };
  from: { x: number; y: number };
  to: { x: number; y: number };
  cornerPolicy: string;
  repeat?: number;
};

type LoSFixtureExpected = {
  ok: boolean;
  visible: boolean;
  error?: string;
  trace?: { x: number; y: number }[];
  steps?: number;
  symmetricWithReverse?: boolean;
  checkIntegers?: boolean;
};

function buildRules(map: LoSFixtureInput['map']): MapRules {
  const { width, height, blockedLoS } = map;
  const blocksLoS = new Uint8Array(width * height);
  for (const index of blockedLoS) {
    blocksLoS[index] = 1;
  }
  return {
    mapId: 'fixture-map',
    mapClass: 'combat',
    width,
    height,
    collision: new Uint8Array(width * height),
    blocksLoS,
    exits: [],
    teamASpawns: [],
    teamBSpawns: [],
    mobGroupAnchors: [],
  };
}

function query(input: LoSFixtureInput): LoSResult {
  const rules = buildRules(input.map);
  return hasLineOfSight(input.from, input.to, rules, input.cornerPolicy as CornerPolicy);
}

function traceOf(input: LoSFixtureInput): { x: number; y: number }[] {
  const rules = buildRules(input.map);
  return hasLoSTrace(input.from, input.to, rules, input.cornerPolicy as CornerPolicy);
}

describe('Supercover LoS (fixture cases)', () => {
  for (const c of fixture.default.cases) {
    it(c.id, () => {
      const input = c.input;
      const expected = c.expected as LoSFixtureExpected;

      const result = query(input);
      expect(result.ok).toBe(expected.ok);
      if (result.ok) {
        expect(result.visible).toBe(expected.visible);
      } else {
        expect(result.error).toBe(expected.error);
      }

      if (expected.trace !== undefined) {
        const trace = traceOf(input);
        expect(trace).toEqual(expected.trace);
      }
    });
  }
});

describe('hasLoSTrace steps count', () => {
  it('steps equals distance + 1 for a clear line', () => {
    const rules: MapRules = {
      mapId: 'map-01',
      mapClass: 'combat',
      width: 5,
      height: 5,
      collision: new Uint8Array(25),
      blocksLoS: new Uint8Array(25),
      exits: [],
      teamASpawns: [],
      teamBSpawns: [],
      mobGroupAnchors: [],
    };
    const trace = hasLoSTrace({ x: 0, y: 0 }, { x: 4, y: 0 }, rules, 'strict');
    expect(trace.length).toBe(5);
  });
});
