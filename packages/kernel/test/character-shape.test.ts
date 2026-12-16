import { describe, it } from 'vitest';
import type { Character, CharacterName } from '../src/index';

const baseCharacterFields = {
  templateId: undefined as string | undefined,
  team: 'A' as 'A' | 'B',
  isPlayer: true,
  currentAp: 6,
  currentWp: 4,
  spellXp: {} as Record<string, number>,
  position: { x: 0, y: 0 },
};

describe('Character equipment and inventory shape (character-shape)', () => {
  it('equipment accepts every defined slot and inventory is typed', () => {
    // Valid character literal
    const char: Character = {
      id: 'char-0001',
      name: 'Aeliana' as CharacterName,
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
      spells: [],
      equipment: {
        weapon: 'item-sword',
        armor: 'item-vest',
        accessory: 'item-ring',
      },
      inventory: ['item-staff'],
      ...baseCharacterFields,
    };
    void char;
  });

  it('equipment rejects unknown slot key (e.g. "helmet")', () => {
    const char: Character = {
      id: 'char-0001',
      name: 'Aeliana' as CharacterName,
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
      spells: [],
      equipment: {
        // @ts-expect-error helmet is not an EquipmentSlot
        helmet: 'item-sword',
      },
      inventory: [],
      ...baseCharacterFields,
    };
    void char;
  });

  it('equipment values reject non-strings', () => {
    const char: Character = {
      id: 'char-0001',
      name: 'Aeliana' as CharacterName,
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
      spells: [],
      equipment: {
        // @ts-expect-error 42 is not an ItemId (string)
        weapon: 42,
      },
      inventory: [],
      ...baseCharacterFields,
    };
    void char;
  });

  it('inventory rejects mutation (push)', () => {
    const char: Character = {
      id: 'char-0001',
      name: 'Aeliana' as CharacterName,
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
      spells: [],
      equipment: {},
      inventory: ['item-sword'],
      ...baseCharacterFields,
    };

    // @ts-expect-error push does not exist on readonly ItemId[]
    char.inventory.push('item-vest');
  });
});
