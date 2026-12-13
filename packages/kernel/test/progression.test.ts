import { describe, expect, it } from 'vitest';
import { awardXp, type CharacterResult, type Character } from '../src/index';

const xpThresholdFixture = await import('../../../fixtures/progression/xp-threshold.json', {
  with: { type: 'json' },
});

const levelCapFixture = await import('../../../fixtures/progression/level-cap.json', {
  with: { type: 'json' },
});

const invalidXpFixture = await import('../../../fixtures/progression/invalid-xp.json', {
  with: { type: 'json' },
});

const immutableFieldsFixture = await import('../../../fixtures/progression/immutable-fields.json', {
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

describe('awardXp', () => {
  describe('xp-threshold requirement', () => {
    for (const c of xpThresholdFixture.default.cases) {
      it(c.id, () => {
        const inputCharacter = c.input.character as unknown as Character;
        const result: CharacterResult = awardXp(inputCharacter, c.input.xpAmount);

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
      });
    }
  });

  describe('level-cap requirement', () => {
    for (const c of levelCapFixture.default.cases) {
      it(c.id, () => {
        const inputCharacter = c.input.character as unknown as Character;
        const result: CharacterResult = awardXp(inputCharacter, c.input.xpAmount);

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
      });
    }
  });

  describe('invalid-xp requirement', () => {
    for (const c of invalidXpFixture.default.cases) {
      it(c.id, () => {
        const inputCharacter = c.input.character as unknown as Character;
        const result: CharacterResult = awardXp(inputCharacter, c.input.xpAmount);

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
      });
    }
  });

  describe('immutable-fields requirement', () => {
    for (const c of immutableFieldsFixture.default.cases) {
      it(c.id, () => {
        const inputCharacter = c.input.character as unknown as Character;
        const result: CharacterResult = awardXp(inputCharacter, c.input.xpAmount);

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
      });
    }
  });
});
