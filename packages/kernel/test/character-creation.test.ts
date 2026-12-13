import { describe, expect, it } from 'vitest';
import { createCharacter, type CharacterResult } from '../src/index';

const fixture = await import('../../../fixtures/kernel/character-creation.json', {
  with: { type: 'json' },
});

describe('Character creation (fixture cases)', () => {
  for (const c of fixture.default.cases) {
    it(c.id, () => {
      const result: CharacterResult = createCharacter(c.input.name);

      if (c.expected.ok === true) {
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value.name).toBe(c.expected.name);
          if (c.expected.id !== undefined) {
            expect(result.value.id).toBe(c.expected.id);
          }
          // Full Character base stats per spec (spec.md lines 20–23)
          expect(result.value.level).toBe(1);
          expect(result.value.experience).toBe(0);
          expect(result.value.attack).toBe(10);
          expect(result.value.defense).toBe(10);
          expect(result.value.speed).toBe(10);
          expect(result.value.vitality).toBe(10);
          expect(result.value.maxHp).toBe(10);
          expect(result.value.currentHp).toBe(10);
          expect(result.value.availableStatPoints).toBe(0);
          expect(result.value.spells).toEqual(['spell-strike']);
          expect(result.value.equipment).toEqual({});
          expect(result.value.inventory).toEqual([]);
        }
      } else {
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect('value' in result).toBe(false);
          expect(result.error).toBe(c.expected.error);
        }
      }
    });
  }
});
