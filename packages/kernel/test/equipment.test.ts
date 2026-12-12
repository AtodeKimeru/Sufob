import { describe, expect, it } from 'vitest';
import type { Character, EquipmentSlot } from '../src/index';
import { itemCatalog, getItem } from '../src/items/catalog';
import type { ItemCatalogEntry } from '../src/items/types';
import { equipItem } from '../src/equipment/equip';
import { unequipItem } from '../src/equipment/unequip';
import type { EquipmentResult, EquipmentError } from '../src/equipment/types';

const itemCatalogFixture = await import('../../../fixtures/progression/item-catalog.json', {
  with: { type: 'json' },
});

const equipFixture = await import('../../../fixtures/progression/equip.json', {
  with: { type: 'json' },
});

const equipReplaceFixture = await import('../../../fixtures/progression/equip-replace.json', {
  with: { type: 'json' },
});

const unequipFixture = await import('../../../fixtures/progression/unequip.json', {
  with: { type: 'json' },
});

const equipRejectionsFixture = await import('../../../fixtures/progression/equip-rejections.json', {
  with: { type: 'json' },
});

describe('Static immutable item catalog (item-catalog.json)', () => {
  it('catalog-contains-exactly-the-four-defined-entries', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'catalog-contains-exactly-the-four-defined-entries'
    )!;
    expect(itemCatalog).toEqual(c.expected.catalog);
  });

  it('each-entry-carries-exactly-the-catalog-fields', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'each-entry-carries-exactly-the-catalog-fields'
    )!;
    const expected = c.expected as unknown as {
      entryKeys: [string, string[]][];
      bonusKeys: [string, string[]][];
      slots: string[];
      bonusValuesAreIntegers: boolean;
    };
    expect(itemCatalog).toHaveLength(4);
    for (let i = 0; i < itemCatalog.length; i++) {
      const entry = itemCatalog[i] as unknown as ItemCatalogEntry;
      const [expectedId, expectedKeys] = expected.entryKeys[i]!;
      expect(entry.id).toBe(expectedId);
      expect(Object.keys(entry).sort()).toEqual([...expectedKeys].sort());

      const [, expectedBonusKeys] = expected.bonusKeys[i]!;
      expect(Object.keys(entry.bonuses).sort()).toEqual([...expectedBonusKeys].sort());
      expect(entry.slot).toBe(expected.slots[i]);

      for (const val of Object.values(entry.bonuses)) {
        expect(Number.isInteger(val)).toBe(true);
      }
    }
  });

  it('catalog-order-uses-the-slot-order-and-then-the-id-tie-break', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'catalog-order-uses-the-slot-order-and-then-the-id-tie-break'
    )!;
    expect(itemCatalog.map((e: ItemCatalogEntry) => e.id)).toEqual(c.expected.ids);
  });

  it('catalog-cannot-be-mutated', () => {
    const c = itemCatalogFixture.default.cases.find((tc) => tc.id === 'catalog-cannot-be-mutated')!;
    expect(Object.isFrozen(itemCatalog)).toBe(c.expected.catalogIsFrozen);
    for (const entry of itemCatalog) {
      expect(Object.isFrozen(entry)).toBe(c.expected.entriesAreFrozen);
    }
    expect(itemCatalog.map((e: ItemCatalogEntry) => e.id)).toEqual(
      c.expected.idsAfterMutationAttempt
    );
  });

  it('lookup-returns-the-matching-entry', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'lookup-returns-the-matching-entry'
    )!;
    const result = getItem(c.input.itemId as string);
    expect(result).toEqual(c.expected.item);
  });

  it('lookup-of-an-unknown-id-returns-undefined', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'lookup-of-an-unknown-id-returns-undefined'
    )!;
    const result = getItem(c.input.itemId as string);
    expect(result).toBeUndefined();
  });

  it('lookup-of-a-non-string-id-returns-undefined', () => {
    const c = itemCatalogFixture.default.cases.find(
      (tc) => tc.id === 'lookup-of-a-non-string-id-returns-undefined'
    )!;
    const result = getItem(c.input.itemId as unknown as string);
    expect(result).toBeUndefined();
  });
});

describe('Equipping an item fills an empty slot (equip.json)', () => {
  for (const c of equipFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      const res: EquipmentResult = equipItem(
        char,
        c.input.itemId as unknown as string,
        c.input.slot as unknown as EquipmentSlot
      );
      expect(res.ok).toBe(c.expected.ok);
      if (res.ok) {
        expect(res.value).toEqual(c.expected.value);
      }
    });
  }
});

describe('Equipping into an occupied slot replaces the equipped item (equip-replace.json)', () => {
  for (const c of equipReplaceFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      const res: EquipmentResult = equipItem(
        char,
        c.input.itemId as unknown as string,
        c.input.slot as unknown as EquipmentSlot
      );
      expect(res.ok).toBe(c.expected.ok);
      if (res.ok) {
        expect(res.value).toEqual(c.expected.value);
      }
    });
  }
});

describe('Unequipping an item empties its slot (unequip.json)', () => {
  for (const c of unequipFixture.default.cases) {
    it(c.id, () => {
      const char = c.input.character as unknown as Character;
      const res: EquipmentResult = unequipItem(char, c.input.slot as unknown as EquipmentSlot);
      expect(res.ok).toBe(c.expected.ok);
      if (res.ok) {
        expect(res.value).toEqual(c.expected.value);
      }
    });
  }
});

describe('Equip and unequip rejections return stable error codes (equip-rejections.json)', () => {
  for (const c of equipRejectionsFixture.default.cases) {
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
      if (!res.ok) {
        expect(res.error).toBe(c.expected.error as EquipmentError);
        expect(Object.keys(res).sort()).toEqual([...c.expected.resultKeys].sort());
        expect('value' in res).toBe(false);
      }
    });
  }
});
