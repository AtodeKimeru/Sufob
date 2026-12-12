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
  cornerPolicy: CornerPolicy;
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

type LoSFixtureCase = {
  id: string;
  description: string;
  input: LoSFixtureInput;
  expected: LoSFixtureExpected;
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
  };
}

function query(input: LoSFixtureInput): LoSResult {
  const rules = buildRules(input.map);
  return hasLineOfSight(input.from, input.to, rules, input.cornerPolicy);
}

function traceOf(input: LoSFixtureInput): { x: number; y: number }[] {
  const rules = buildRules(input.map);
  return hasLoSTrace(input.from, input.to, rules, input.cornerPolicy);
}

function isTraceInteger(trace: { x: number; y: number }[]): boolean {
  return trace.every((cell) => Number.isInteger(cell.x) && Number.isInteger(cell.y));
}

const cases = fixture.default.cases as LoSFixtureCase[];

describe('hasLineOfSight — fixture cases (supercover-corner)', () => {
  for (const c of cases) {
    it(c.id, () => {
      const result = query(c.input);
      const expected = c.expected;

      expect(result.ok).toBe(expected.ok);
      expect(result.visible).toBe(expected.visible);

      if (typeof expected.error === 'string') {
        expect(!result.ok ? result.error : undefined).toBe(expected.error);
      } else {
        expect(!result.ok ? result.error : undefined).toBeUndefined();
      }

      if (typeof expected.trace !== 'undefined') {
        expect(result.ok ? result.trace : undefined).toEqual(expected.trace);
      }

      if (typeof expected.steps === 'number') {
        const trace = traceOf(c.input);
        // Iterations = transitions between consecutive visited cells.
        expect(trace.length - 1).toBe(expected.steps);
      }

      if (expected.checkIntegers) {
        const trace = traceOf(c.input);
        expect(isTraceInteger(trace)).toBe(true);
      }

      if (expected.symmetricWithReverse) {
        const rules = buildRules(c.input.map);
        const forward = hasLineOfSight(c.input.from, c.input.to, rules, c.input.cornerPolicy);
        const reverse = hasLineOfSight(c.input.to, c.input.from, rules, c.input.cornerPolicy);
        expect(reverse.visible).toBe(forward.visible);
        expect(reverse.ok).toBe(forward.ok);
      }

      // Determinism: repeated calls return identical results.
      if (typeof c.input.repeat === 'number' && c.input.repeat > 1) {
        const rules = buildRules(c.input.map);
        const first = hasLineOfSight(c.input.from, c.input.to, rules, c.input.cornerPolicy);
        const second = hasLineOfSight(c.input.from, c.input.to, rules, c.input.cornerPolicy);
        expect(second).toEqual(first);
      }
    });
  }
});

describe('hasLoSTrace — integer coordinates (fixture determinism)', () => {
  for (const c of cases) {
    if (!c.expected.checkIntegers) continue;
    it(`trace integers for ${c.id}`, () => {
      const trace = traceOf(c.input);
      expect(isTraceInteger(trace)).toBe(true);
    });
  }
});

describe('smallMapExhaustiveSymmetry — all cell pairs symmetric', () => {
  const spec = fixture.default.smallMapExhaustiveSymmetry;
  const { width, height, blockedLoS } = spec.map;
  const blocksLoS = new Uint8Array(width * height);
  for (const index of blockedLoS) {
    blocksLoS[index] = 1;
  }
  const rules: MapRules = {
    mapId: 'symmetry-map',
    mapClass: 'combat',
    width,
    height,
    collision: new Uint8Array(width * height),
    blocksLoS,
    exits: [],
    teamASpawns: [],
    teamBSpawns: [],
  };

  for (const policy of spec.policies as CornerPolicy[]) {
    it(`all ${width * height}² cell pairs symmetric under ${policy}`, () => {
      let symmetric = 0;
      let total = 0;
      for (let yA = 0; yA < height; yA++) {
        for (let xA = 0; xA < width; xA++) {
          for (let yB = 0; yB < height; yB++) {
            for (let xB = 0; xB < width; xB++) {
              const a = { x: xA, y: yA };
              const b = { x: xB, y: yB };
              const forward = hasLineOfSight(a, b, rules, policy);
              const reverse = hasLineOfSight(b, a, rules, policy);
              total++;
              if (forward.ok && reverse.ok && forward.visible === reverse.visible) {
                symmetric++;
              } else {
                // Fail fast with a concrete counter-example.
                expect(forward.visible).toBe(reverse.visible);
              }
            }
          }
        }
      }
      expect(symmetric).toBe(total);
      expect(spec.expectedAllSymmetric).toBe(true);
    });
  }
});

describe('hasLineOfSight & hasLoSTrace — blocked path trace behavior', () => {
  it('returns trace up to obstruction when blocked by intermediate obstacle', () => {
    const rules: MapRules = {
      mapId: 'test-map',
      mapClass: 'combat',
      width: 5,
      height: 5,
      collision: new Uint8Array(25),
      blocksLoS: new Uint8Array(25),
      exits: [],
      teamASpawns: [],
      teamBSpawns: [],
    };
    // Block cell (2, 0)
    rules.blocksLoS[2] = 1;

    const res = hasLineOfSight({ x: 0, y: 0 }, { x: 4, y: 0 }, rules, 'strict', true);
    expect(res.ok).toBe(true);
    expect(res.visible).toBe(false);
    if (res.ok) {
      expect(res.trace).toEqual([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
      ]);
    }

    const trace = hasLoSTrace({ x: 0, y: 0 }, { x: 4, y: 0 }, rules, 'strict');
    expect(trace).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
  });

  it('returns empty array when out of bounds', () => {
    const rules: MapRules = {
      mapId: 'test-map',
      mapClass: 'combat',
      width: 5,
      height: 5,
      collision: new Uint8Array(25),
      blocksLoS: new Uint8Array(25),
      exits: [],
      teamASpawns: [],
      teamBSpawns: [],
    };
    const trace = hasLoSTrace({ x: -1, y: 0 }, { x: 4, y: 0 }, rules, 'strict');
    expect(trace).toEqual([]);
  });
});
