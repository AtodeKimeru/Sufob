import { describe, expect, it } from 'vitest';
import type { Character } from '../src/index';
import { getEffectiveStats } from '../src/equipment/effective-stats';

const effectiveStatsFixture = await import('../../../fixtures/progression/effective-stats.json', {
  with: { type: 'json' },
});

const effectiveStatsClampFixture = await import(
  '../../../fixtures/progression/effective-stats-clamp.json',
  {
    with: { type: 'json' },
  }
);

describe('Effective stats add equipped bonuses to base stats (effective-stats.json)', () => {
  for (const c of effectiveStatsFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      const stats = getEffectiveStats(char);
      const expectedStats = c.expected.effectiveStats;
      if (expectedStats !== undefined) {
        expect(stats).toEqual(expectedStats);
      }

      if (c.id === 'result-contains-exactly-the-seven-stat-keys') {
        expect(Object.keys(stats).sort()).toEqual(
          ['attack', 'defense', 'speed', 'maxHp', 'maxMp', 'currentHp', 'currentMp'].sort()
        );
        expect('vitality' in stats).toBe(false);
      }

      if (c.id === 'the-query-does-not-mutate-the-character-and-is-repeatable') {
        const stats2 = getEffectiveStats(char);
        expect(stats2).toEqual(stats);
      }
    });
  }
});

describe('Effective current HP and MP are clamped to the effective maximum (effective-stats-clamp.json)', () => {
  for (const c of effectiveStatsClampFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      const stats = getEffectiveStats(char);
      const expectedStats = c.expected.effectiveStats;
      if (expectedStats !== undefined) {
        expect(stats).toEqual(expectedStats);
      }

      if ('inputCharacter' in c.expected) {
        expect(char).toEqual(c.expected.inputCharacter);
      }
    });
  }
});
