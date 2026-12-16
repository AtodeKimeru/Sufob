import { describe, expect, it } from 'vitest';
import type { MonsterTemplate } from '../src/monsters';
import { getMonsterTemplate, createMonsterCharacter, monsterTemplates } from '../src/monsters';

const fixture = await import('../../../fixtures/world/monster-templates.json', {
  with: { type: 'json' },
});

type FixtureCase = {
  id: string;
  input: { templateId: string };
  expected:
    | {
        id: string;
        level: number;
        stats: Record<string, number>;
        spells: string[];
      }
    | { ok: false; error: string };
};

describe('monster-templates — fixture cases (monster-templates.json)', () => {
  for (const c of fixture.default.cases as FixtureCase[]) {
    it(c.id, () => {
      const { templateId } = c.input;
      const result = getMonsterTemplate(templateId);
      const expected = c.expected;

      if ('ok' in expected && expected.ok === false) {
        // Unknown template case
        expect(result).toBeUndefined();
      } else {
        // Valid template case - narrow the type
        const expectedValid = expected as FixtureCase['expected'] & {
          id: string;
          level: number;
          stats: Record<string, number>;
          spells: string[];
        };
        expect(result).toBeDefined();
        if (!result) return;

        const template = result as MonsterTemplate;
        expect(template.id).toBe(expectedValid.id);
        expect(template.level).toBe(expectedValid.level);
        expect(template.spells).toEqual(expectedValid.spells);

        // Check all 36 BaseStats fields
        const expectedStats = expectedValid.stats;
        const actualStats = template.stats;

        expect(actualStats.hp).toBe(expectedStats.hp);
        expect(actualStats.mp).toBe(expectedStats.mp);
        expect(actualStats.ap).toBe(expectedStats.ap);
        expect(actualStats.wp).toBe(expectedStats.wp);
        expect(actualStats.mpMax).toBe(expectedStats.mpMax);
        expect(actualStats.apMax).toBe(expectedStats.apMax);
        expect(actualStats.wpMax).toBe(expectedStats.wpMax);
        expect(actualStats.initiative).toBe(expectedStats.initiative);
        expect(actualStats.prospecting).toBe(expectedStats.prospecting);
        expect(actualStats.wisdom).toBe(expectedStats.wisdom);
        expect(actualStats.vitality).toBe(expectedStats.vitality);
        expect(actualStats.strength).toBe(expectedStats.strength);
        expect(actualStats.intelligence).toBe(expectedStats.intelligence);
        expect(actualStats.chance).toBe(expectedStats.chance);
        expect(actualStats.agility).toBe(expectedStats.agility);
        expect(actualStats.range).toBe(expectedStats.range);
        expect(actualStats.dodgeAp).toBe(expectedStats.dodgeAp);
        expect(actualStats.dodgeMp).toBe(expectedStats.dodgeMp);
        expect(actualStats.tackleBlock).toBe(expectedStats.tackleBlock);
        expect(actualStats.tackleEvade).toBe(expectedStats.tackleEvade);
        expect(actualStats.damageBonus).toBe(expectedStats.damageBonus);
        expect(actualStats.damageReduction).toBe(expectedStats.damageReduction);
        expect(actualStats.criticalDamageBonus).toBe(expectedStats.criticalDamageBonus);
        expect(actualStats.criticalResistance).toBe(expectedStats.criticalResistance);
        expect(actualStats.pushDamageBonus).toBe(expectedStats.pushDamageBonus);
        expect(actualStats.pushDamageReduction).toBe(expectedStats.pushDamageReduction);
        expect(actualStats.neutralResistance).toBe(expectedStats.neutralResistance);
        expect(actualStats.earthResistance).toBe(expectedStats.earthResistance);
        expect(actualStats.fireResistance).toBe(expectedStats.fireResistance);
        expect(actualStats.waterResistance).toBe(expectedStats.waterResistance);
        expect(actualStats.airResistance).toBe(expectedStats.airResistance);
        expect(actualStats.neutralDamageBonus).toBe(expectedStats.neutralDamageBonus);
        expect(actualStats.earthDamageBonus).toBe(expectedStats.earthDamageBonus);
        expect(actualStats.fireDamageBonus).toBe(expectedStats.fireDamageBonus);
        expect(actualStats.waterDamageBonus).toBe(expectedStats.waterDamageBonus);
        expect(actualStats.airDamageBonus).toBe(expectedStats.airDamageBonus);
      }
    });
  }
});

describe('createMonsterCharacter', () => {
  it('creates goblin character with deterministic id', () => {
    const char = createMonsterCharacter('goblin', 'goblin-001');

    // Core identity
    expect(char.id).toBe('goblin-001');
    expect(char.templateId).toBe('goblin');
    expect(char.level).toBe(1);

    // Monster-specific fields
    expect(char.team).toBe('B');
    expect(char.isPlayer).toBe(false);

    // Stats mapped from template
    expect(char.maxHp).toBe(30);
    expect(char.currentHp).toBe(30);
    expect(char.maxMp).toBe(10);
    expect(char.currentMp).toBe(10);
    expect(char.currentAp).toBe(6);
    expect(char.currentWp).toBe(4);

    // Spells from template
    expect(char.spells).toEqual(['spell-strike']);

    // Defaults
    expect(char.experience).toBe(0);
    expect(char.equipment).toEqual({});
    expect(char.spellXp).toEqual({});
    expect(char.position).toEqual({ x: 0, y: 0 });
    expect(char.availableStatPoints).toBe(0);
  });

  it('creates multiple instances from same template with different ids', () => {
    const char1 = createMonsterCharacter('goblin', 'goblin-001');
    const char2 = createMonsterCharacter('goblin', 'goblin-002');

    // Different instance ids
    expect(char1.id).toBe('goblin-001');
    expect(char2.id).toBe('goblin-002');

    // Same stats
    expect(char1.maxHp).toBe(char2.maxHp);
    expect(char1.currentHp).toBe(char2.currentHp);
    expect(char1.maxMp).toBe(char2.maxMp);
    expect(char1.currentMp).toBe(char2.currentMp);
    expect(char1.currentAp).toBe(char2.currentAp);
    expect(char1.currentWp).toBe(char2.currentWp);
    expect(char1.spells).toEqual(char2.spells);
    expect(char1.level).toBe(char2.level);
    expect(char1.templateId).toBe(char2.templateId);
    expect(char1.team).toBe(char2.team);
    expect(char1.isPlayer).toBe(char2.isPlayer);
  });

  it('creates goblin-archer with correct stats and spells', () => {
    const char = createMonsterCharacter('goblin-archer', 'archer-001');

    expect(char.id).toBe('archer-001');
    expect(char.templateId).toBe('goblin-archer');
    expect(char.level).toBe(1);
    expect(char.maxHp).toBe(25);
    expect(char.currentHp).toBe(25);
    expect(char.maxMp).toBe(8);
    expect(char.currentMp).toBe(8);
    expect(char.currentAp).toBe(6);
    expect(char.currentWp).toBe(4);
    expect(char.spells).toEqual(['spell-strike', 'spell-spark']);
    expect(char.team).toBe('B');
    expect(char.isPlayer).toBe(false);
  });

  it('creates orc with correct stats and spells', () => {
    const char = createMonsterCharacter('orc', 'orc-001');

    expect(char.id).toBe('orc-001');
    expect(char.templateId).toBe('orc');
    expect(char.level).toBe(2);
    expect(char.maxHp).toBe(60);
    expect(char.currentHp).toBe(60);
    expect(char.maxMp).toBe(8);
    expect(char.currentMp).toBe(8);
    expect(char.currentAp).toBe(5);
    expect(char.currentWp).toBe(3);
    expect(char.spells).toEqual(['spell-strike', 'spell-burst']);
    expect(char.team).toBe('B');
    expect(char.isPlayer).toBe(false);
  });

  it('creates slime with correct stats and spells', () => {
    const char = createMonsterCharacter('slime', 'slime-001');

    expect(char.id).toBe('slime-001');
    expect(char.templateId).toBe('slime');
    expect(char.level).toBe(1);
    expect(char.maxHp).toBe(45);
    expect(char.currentHp).toBe(45);
    expect(char.maxMp).toBe(5);
    expect(char.currentMp).toBe(5);
    expect(char.currentAp).toBe(4);
    expect(char.currentWp).toBe(2);
    expect(char.spells).toEqual(['spell-strike']);
    expect(char.team).toBe('B');
    expect(char.isPlayer).toBe(false);
  });

  it('throws for unknown template', () => {
    expect(() => createMonsterCharacter('unknown', 'test-001')).toThrow(
      'Monster template not found: unknown'
    );
  });
});

describe('monsterTemplates map', () => {
  it('contains all four MVP templates', () => {
    expect(monsterTemplates.has('goblin')).toBe(true);
    expect(monsterTemplates.has('goblin-archer')).toBe(true);
    expect(monsterTemplates.has('orc')).toBe(true);
    expect(monsterTemplates.has('slime')).toBe(true);
    expect(monsterTemplates.size).toBe(4);
  });

  it('getMonsterTemplate returns correct template for each id', () => {
    const goblin = getMonsterTemplate('goblin');
    const archer = getMonsterTemplate('goblin-archer');
    const orc = getMonsterTemplate('orc');
    const slime = getMonsterTemplate('slime');

    expect(goblin?.id).toBe('goblin');
    expect(archer?.id).toBe('goblin-archer');
    expect(orc?.id).toBe('orc');
    expect(slime?.id).toBe('slime');
  });

  it('getMonsterTemplate returns undefined for unknown id', () => {
    const result = getMonsterTemplate('not-a-template');
    expect(result).toBeUndefined();
  });
});
