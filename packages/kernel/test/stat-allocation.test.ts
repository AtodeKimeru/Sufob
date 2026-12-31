import { describe, expect, it } from 'vitest';
import { allocateStatPoints, type CharacterResult, type Character } from '../src/index';

const fixture = await import('../../../fixtures/progression/stat-allocation.json', {
  with: { type: 'json' },
});

function verifyCharacter(actual: Character, expected: Record<string, unknown>) {
  expect(actual.id).toBe(expected.id);
  expect(actual.name).toBe(expected.name);
  expect(actual.level).toBe(expected.level);
  expect(actual.experience).toBe(expected.experience);
  expect(actual.availableStatPoints).toBe(expected.availableStatPoints);
  expect(actual.attack).toBe(expected.attack);
  expect(actual.defense).toBe(expected.defense);
  expect(actual.speed).toBe(expected.speed);
  expect(actual.vitality).toBe(expected.vitality);
  expect(actual.maxHp).toBe(expected.maxHp);
  expect(actual.currentHp).toBe(expected.currentHp);
  expect(actual.maxMp).toBe(expected.maxMp);
  expect(actual.currentMp).toBe(expected.currentMp);
  expect(actual.spells).toEqual(expected.spells);
  expect(actual.equipment).toEqual(expected.equipment);
  expect(actual.inventory).toEqual(expected.inventory);
}

describe('allocateStatPoints (fixture cases)', () => {
  for (const c of fixture.default.cases) {
    it(c.id, () => {
      const inputCharacter = c.input.character as unknown as Character;
      const inputStat = c.input.stat as string;
      const inputPoints = c.input.points as number;
      const result: CharacterResult = allocateStatPoints(inputCharacter, inputStat, inputPoints);

      // Immutability snapshot: capture input before the call
      const inputSnapshot = JSON.stringify(inputCharacter);

      if (c.expected.ok === true) {
        expect(result.ok).toBe(true);
        if (result.ok) {
          const exp = (
            c.expected as unknown as {
              ok: boolean;
              character: Record<string, unknown>;
            }
          ).character;
          verifyCharacter(result.value, exp);
        }
      } else {
        expect(result.ok).toBe(false);
        if (!result.ok) {
          const err = (
            c.expected as unknown as {
              ok: boolean;
              error: string;
            }
          ).error;
          expect(result.error).toBe(err);
        }
      }

      // Input character must not be mutated by allocateStatPoints
      expect(JSON.stringify(inputCharacter)).toBe(inputSnapshot);
    });
  }
});

describe('allocateStatPoints (inline edge cases)', () => {
  const baseCharacter = {
    id: 'char-0001',
    name: 'Aeliana',
    level: 2,
    experience: 100,
    availableStatPoints: 5,
    attack: 10,
    defense: 10,
    speed: 10,
    vitality: 10,
    maxHp: 10,
    currentHp: 7,
    maxMp: 3,
    currentMp: 3,
    spells: ['spell-strike'],
    equipment: {} as Record<string, unknown>,
    inventory: [] as unknown[],
  } as unknown as Parameters<typeof allocateStatPoints>[0];

  function expectRejection(result: unknown, code: string) {
    expect(result).toMatchObject({ ok: false, error: code });
  }

  it('rejects NaN points as invalid-stat-points-amount without throwing', () => {
    let threw = false;
    let result: unknown;
    try {
      result = allocateStatPoints(baseCharacter, 'attack', NaN);
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    expectRejection(result, 'invalid-stat-points-amount');
  });

  it('rejects Infinity points as invalid-stat-points-amount without throwing', () => {
    let threw = false;
    let result: unknown;
    try {
      result = allocateStatPoints(baseCharacter, 'attack', Infinity);
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    expectRejection(result, 'invalid-stat-points-amount');
  });

  it('rejects unsafe integer points as invalid-stat-points-amount', () => {
    const result = allocateStatPoints(baseCharacter, 'attack', Number.MAX_SAFE_INTEGER + 1);
    expectRejection(result, 'invalid-stat-points-amount');
  });
});
