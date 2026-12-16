import { describe, expect, it } from 'vitest';
import { spellCatalog, getSpell, listKnownSpells, awardXp, createCharacter } from '../src/index';
import type { Character, CharacterResult, CharacterName } from '../src/index';

const spellCatalogFixture = await import('../../../fixtures/progression/spell-catalog.json', {
  with: { type: 'json' },
});

const spellUnlocksFixture = await import('../../../fixtures/progression/spell-unlocks.json', {
  with: { type: 'json' },
});

const knownSpellsFixture = await import('../../../fixtures/progression/known-spells.json', {
  with: { type: 'json' },
});

const startingSpellFixture = await import('../../../fixtures/progression/starting-spell.json', {
  with: { type: 'json' },
});

describe('spell catalog', () => {
  describe('static immutable spell catalog', () => {
    for (const c of spellCatalogFixture.default.cases) {
      it(c.id, () => {
        if (c.id === 'catalog-has-exactly-five-entries-in-catalog-order') {
          const expected = (c.expected as { catalog: unknown[] }).catalog;
          expect(spellCatalog).toHaveLength(5);
          expect(spellCatalog[0]).toEqual(expected[0]);
          expect(spellCatalog[1]).toEqual(expected[1]);
          expect(spellCatalog[2]).toEqual(expected[2]);
          expect(spellCatalog[3]).toEqual(expected[3]);
          expect(spellCatalog[4]).toEqual(expected[4]);
        } else if (c.id === 'lookup-known-id-returns-the-full-entry') {
          const result = getSpell((c.input as { spellId: string }).spellId);
          expect(result).toEqual((c.expected as { spell: unknown }).spell);
        } else if (c.id === 'lookup-unknown-id-returns-undefined') {
          const result = getSpell((c.input as { spellId: string }).spellId);
          expect(result).toBeUndefined();
        }
      });
    }
  });

  it('catalog is frozen', () => {
    expect(Object.isFrozen(spellCatalog)).toBe(true);
    spellCatalog.forEach((spell) => {
      expect(Object.isFrozen(spell)).toBe(true);
    });
  });
});

describe('awardXp spell unlocks', () => {
  for (const c of spellUnlocksFixture.default.cases) {
    it(c.id, () => {
      const inputCharacter = c.input.character as unknown as Character;
      const result: CharacterResult = awardXp(
        inputCharacter,
        (c.input as { xpAmount: number }).xpAmount
      );

      if (c.expected.ok === true) {
        expect(result.ok).toBe(true);
        if (result.ok) {
          const expected = c.expected as { character: Record<string, unknown> };
          expect(result.value.level).toBe(expected.character.level);
          expect(result.value.experience).toBe(expected.character.experience);
          expect(result.value.availableStatPoints).toBe(expected.character.availableStatPoints);
          expect(result.value.spells).toEqual(expected.character.spells);
        }
      } else {
        expect(result.ok).toBe(false);
      }
    });
  }
});

describe('listKnownSpells', () => {
  for (const c of knownSpellsFixture.default.cases) {
    it(c.id, () => {
      const character = c.input.character as unknown as Character;
      const result = listKnownSpells(character);
      expect(result).toEqual((c.expected as { knownSpells: unknown[] }).knownSpells);
    });
  }

  it('query does not mutate the character', () => {
    const baseCharacterFields = {
      templateId: undefined as string | undefined,
      team: 'A' as 'A' | 'B',
      isPlayer: true,
      currentAp: 6,
      currentWp: 4,
      spellXp: {} as Record<string, number>,
      position: { x: 0, y: 0 },
    };

    const character = {
      id: 'char-001',
      name: 'Test' as CharacterName,
      level: 1,
      experience: 0,
      attack: 10,
      defense: 10,
      speed: 10,
      vitality: 10,
      maxHp: 10,
      currentHp: 10,
      maxMp: 3,
      currentMp: 3,
      availableStatPoints: 0,
      spells: ['spell-strike', 'spell-spark'] as const,
      equipment: {} as const,
      inventory: [] as const,
      ...baseCharacterFields,
    };

    const result1 = listKnownSpells(character);
    const result2 = listKnownSpells(character);

    expect(result1).toEqual(result2);
    expect(character.spells).toEqual(['spell-strike', 'spell-spark']);
  });

  it('invalid XP rejects before any unlock', async () => {
    const fixture = await import('../../../fixtures/progression/invalid-xp.json', {
      with: { type: 'json' },
    });

    const inputCharacter = fixture.default.cases[0]!.input.character as unknown as Character;
    const result: CharacterResult = awardXp(inputCharacter, 0);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('XP amount must be positive');
    }

    const knownSpells = listKnownSpells(inputCharacter);
    expect(knownSpells).toEqual([]);
  });
});

describe('starting spell', () => {
  it('created level-1 character starts with spell-strike', () => {
    const result: CharacterResult = createCharacter('Aeliana' as CharacterName);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.spells).toEqual(['spell-strike']);
    }
  });
});

describe('createCharacter spell seed', () => {
  for (const c of startingSpellFixture.default.cases) {
    it(c.id, () => {
      const result: CharacterResult = createCharacter((c.input as { name: CharacterName }).name);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.spells).toEqual(
          (c.expected as { character: Record<string, unknown> }).character.spells as string[]
        );
      }
    });
  }
});
