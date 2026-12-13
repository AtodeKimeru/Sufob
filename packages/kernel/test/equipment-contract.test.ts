import { describe, expect, it } from 'vitest';
import type { Character, EquipmentSlot } from '../src/index';
import { equipItem } from '../src/equipment/equip';
import { unequipItem } from '../src/equipment/unequip';
import type { EquipmentResult } from '../src/equipment/types';

const equipmentResultFixture = await import('../../../fixtures/kernel/equipment-result.json', {
  with: { type: 'json' },
});

const equipmentPurityFixture = await import('../../../fixtures/kernel/equipment-purity.json', {
  with: { type: 'json' },
});

describe('Equip and unequip result envelope (equipment-result.json)', () => {
  for (const c of equipmentResultFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      let res: EquipmentResult;
      if (c.input.operation === 'equipItem') {
        res = equipItem(
          char,
          c.input.itemId as unknown as string,
          c.input.slot as unknown as EquipmentSlot
        );
      } else {
        res = unequipItem(char, c.input.slot as unknown as EquipmentSlot);
      }

      expect(res.ok).toBe(c.expected.ok);
      expect(Object.keys(res).sort()).toEqual([...c.expected.resultKeys].sort());

      if (res.ok) {
        expect(res.value).toEqual((c.expected as Record<string, unknown>).value);
        expect('error' in res).toBe(false);
      } else {
        expect(res.error).toBe((c.expected as Record<string, unknown>).error);
        expect('value' in res).toBe(false);
      }
    });
  }
});

describe('Equip and unequip purity (equipment-purity.json)', () => {
  it('input-character-is-not-mutated', () => {
    const c = equipmentPurityFixture.default.cases.find(
      (tc) => tc.id === 'input-character-is-not-mutated'
    )!;
    const char = c.input.character as unknown as Character;
    const res = equipItem(
      char,
      c.input.itemId as unknown as string,
      c.input.slot as unknown as EquipmentSlot
    );
    expect(res.ok).toBe(c.expected.ok);
    const expProjection = (c.expected as Record<string, unknown>).inputProjection as {
      attack: number;
      equipment: Record<string, string>;
      inventory: string[];
    };
    expect(char.attack).toBe(expProjection.attack);
    expect(char.equipment).toEqual(expProjection.equipment);
    expect(char.inventory).toEqual(expProjection.inventory);
  });

  it('repeated-calls-with-equal-input-produce-identical-results', () => {
    const c = equipmentPurityFixture.default.cases.find(
      (tc) => tc.id === 'repeated-calls-with-equal-input-produce-identical-results'
    )!;
    const [c1, c2] = c.input.characters as unknown as [Character, Character];
    const res1 = equipItem(
      c1,
      c.input.itemId as unknown as string,
      c.input.slot as unknown as EquipmentSlot
    );
    const res2 = equipItem(
      c2,
      c.input.itemId as unknown as string,
      c.input.slot as unknown as EquipmentSlot
    );

    expect(res1.ok).toBe(true);
    expect(res2.ok).toBe(true);
    expect(res1).toEqual(res2);
    expect(c1).toEqual(c2);
  });

  it('non-string-item-id-does-not-throw', () => {
    const c = equipmentPurityFixture.default.cases.find(
      (tc) => tc.id === 'non-string-item-id-does-not-throw'
    )!;
    const char = c.input.character as unknown as Character;
    let res: EquipmentResult | undefined;
    expect(() => {
      res = equipItem(
        char,
        c.input.itemId as unknown as string,
        c.input.slot as unknown as EquipmentSlot
      );
    }).not.toThrow();
    expect(res?.ok).toBe(c.expected.ok);
  });

  it('success-returns-a-new-equipment-map-and-inventory-array', () => {
    const c = equipmentPurityFixture.default.cases.find(
      (tc) => tc.id === 'success-returns-a-new-equipment-map-and-inventory-array'
    )!;
    const char = c.input.character as unknown as Character;
    const res = equipItem(
      char,
      c.input.itemId as unknown as string,
      c.input.slot as unknown as EquipmentSlot
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.equipment).not.toBe(char.equipment);
      expect(res.value.inventory).not.toBe(char.inventory);
    }
  });
});
