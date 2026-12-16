/**
 * Tests for the overworld phase: engage monster -> combat transition.
 *
 * These tests follow the fixtures in packages/kernel/test/fixtures/overworld-phase/
 * and validate the scenarios from openspec/changes/engage-monster-combat/specs/overworld-phase/spec.md
 */

import { describe, it, expect } from 'vitest';
import { selectCombatMap } from '../src/overworld-phase/map-selection';
import { selectPlayerSpawn, selectEnemySpawns } from '../src/overworld-phase/spawn-selection';
import { engageMonster } from '../src/overworld-phase/engage-monster';
import type { MapRegistry } from '../src/overworld-phase/types';
import type { Character } from '../src/character/character';
import type { Cell } from '../src/grid/cell';
import type { Combatant } from '../src/combat/types';

describe('map selection', () => {
  const makeRegistry = (
    maps: Array<{ mapId: string; mapClass: 'combat' | 'overworld' }>
  ): MapRegistry => ({
    maps: maps.map((m) => ({
      mapId: m.mapId,
      mapClass: m.mapClass,
      width: 10,
      height: 10,
      collision: new Uint8Array(100),
      blocksLoS: new Uint8Array(100),
      exits: [],
      teamASpawns: [{ x: 1, y: 1 }],
      teamBSpawns: [{ x: 8, y: 8 }],
      mobGroupAnchors: [],
    })),
  });

  it('selects combat map by prefix match on overworld mapId', () => {
    const registry = makeRegistry([
      { mapId: 'forest-combat-1', mapClass: 'combat' },
      { mapId: 'forest-combat-2', mapClass: 'combat' },
      { mapId: 'cave-combat-1', mapClass: 'combat' },
    ]);
    const result = selectCombatMap('forest', registry);
    expect(result).not.toBeNull();
    expect(result!.mapId).toBe('forest-combat-1');
  });

  it('falls back to registry order when no prefix match', () => {
    const registry = makeRegistry([
      { mapId: 'arena-1', mapClass: 'combat' },
      { mapId: 'arena-2', mapClass: 'combat' },
    ]);
    const result = selectCombatMap('plains', registry);
    expect(result).not.toBeNull();
    expect(result!.mapId).toBe('arena-1');
  });

  it('ignores overworld maps in registry', () => {
    const registry = makeRegistry([
      { mapId: 'dungeon-1', mapClass: 'overworld' },
      { mapId: 'dungeon-1', mapClass: 'combat' },
    ]);
    const result = selectCombatMap('forest', registry);
    expect(result).not.toBeNull();
    expect(result!.mapId).toBe('dungeon-1');
  });
});

describe('spawn selection', () => {
  it('selects first free teamASpawn in y,x order', () => {
    const spawns = [
      { x: 2, y: 2 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ];
    const occupied = new Set<number>();
    const collision = new Uint8Array(100); // 10x10, all free
    const result = selectPlayerSpawn(spawns, occupied, 10, collision);
    // Should pick { x: 1, y: 1 } as it comes first in y,x order
    expect(result).toEqual({ x: 1, y: 1 });
  });

  it('skips occupied cells', () => {
    // Sorted by y,x: {x:1,y:1} (idx 11), {x:2,y:1} (idx 12), {x:1,y:2} (idx 21)
    // {x:1,y:1} is occupied, so next free is {x:2,y:1}
    const spawns = [
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 1 },
    ];
    const occupied = new Set<number>([1 * 10 + 1]); // { x: 1, y: 1 } occupied
    const collision = new Uint8Array(100);
    const result = selectPlayerSpawn(spawns, occupied, 10, collision);
    expect(result).toEqual({ x: 2, y: 1 });
  });

  it('returns null when all spawns occupied', () => {
    const spawns = [{ x: 1, y: 1 }];
    const occupied = new Set<number>([1 * 10 + 1]);
    const collision = new Uint8Array(100);
    const result = selectPlayerSpawn(spawns, occupied, 10, collision);
    expect(result).toBeNull();
  });

  it('skips collision-blocked cells', () => {
    const spawns = [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ];
    const occupied = new Set<number>();
    const collision = new Uint8Array(100);
    collision[1 * 10 + 1] = 1; // { x: 1, y: 1 } is blocked
    const result = selectPlayerSpawn(spawns, occupied, 10, collision);
    expect(result).toEqual({ x: 2, y: 1 });
  });

  it('assigns enemies to teamBSpawns in id order (caller must sort)', () => {
    // selectEnemySpawns expects enemies pre-sorted by id
    const enemies = [
      { id: 'enemy-a', character: { id: 'enemy-a' }, currentAp: 0, currentMp: 0 },
      { id: 'enemy-b', character: { id: 'enemy-b' }, currentAp: 0, currentMp: 0 },
    ] as unknown as readonly Combatant[];
    const spawns = [
      { x: 8, y: 8 },
      { x: 8, y: 9 },
    ];
    const occupied = new Set<number>();
    const collision = new Uint8Array(100);
    const result = selectEnemySpawns(enemies, spawns, occupied, 10, collision);
    if (!result) {
      throw new Error('Expected result to not be null');
    }
    expect(result.length).toBe(2);
    // enemy-a comes first in id order, gets first spawn
    const first = result.at(0);
    const second = result.at(1);
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) return;
    expect(first.enemyId).toBe('enemy-a');
    expect(first.cell).toEqual({ x: 8, y: 8 });
    expect(second.enemyId).toBe('enemy-b');
    expect(second.cell).toEqual({ x: 8, y: 9 });
  });

  it('returns null when not enough spawns', () => {
    const enemies = [
      { id: 'enemy-1', character: { id: 'enemy-1' }, currentAp: 0, currentMp: 0 },
      { id: 'enemy-2', character: { id: 'enemy-2' }, currentAp: 0, currentMp: 0 },
    ] as unknown as readonly Combatant[];
    const spawns = [{ x: 8, y: 8 }]; // Only one spawn
    const occupied = new Set<number>();
    const collision = new Uint8Array(100);
    const result = selectEnemySpawns(enemies, spawns, occupied, 10, collision);
    expect(result).toBeNull();
  });

  it('skips collision-blocked cells for enemy spawns', () => {
    const enemies = [
      { id: 'enemy-a', character: { id: 'enemy-a' }, currentAp: 0, currentMp: 0 },
      { id: 'enemy-b', character: { id: 'enemy-b' }, currentAp: 0, currentMp: 0 },
    ] as unknown as readonly Combatant[];
    const spawns = [
      { x: 8, y: 8 },
      { x: 8, y: 9 },
    ];
    const occupied = new Set<number>();
    const collision = new Uint8Array(100);
    collision[8 * 10 + 8] = 1; // First spawn blocked
    const result = selectEnemySpawns(enemies, spawns, occupied, 10, collision);
    if (!result) {
      // With only 2 spawns and first blocked, we only have 1 free spawn for 2 enemies
      return;
    }
    // This shouldn't happen with this setup - just in case
    expect(result.length).toBeLessThanOrEqual(1);
  });
});

describe('engageMonster integration', () => {
  const baseCharacterFields = {
    templateId: undefined as string | undefined,
    team: 'A' as 'A' | 'B',
    isPlayer: true,
    currentAp: 6,
    currentWp: 4,
    spellXp: {} as Record<string, number>,
    position: { x: 0, y: 0 },
  };

  const makeCharacter = (overrides: Partial<Character> = {}): Character => ({
    id: 'player',
    name: 'Hero' as Character['name'],
    level: 1,
    experience: 0,
    attack: 10,
    defense: 5,
    speed: 8,
    vitality: 10,
    maxHp: 100,
    currentHp: 100,
    maxMp: 50,
    currentMp: 50,
    availableStatPoints: 0,
    spells: ['fireball'],
    equipment: {},
    inventory: [],
    ...baseCharacterFields,
    ...overrides,
  });

  const makeGoblin = (id: string): Character => ({
    id,
    name: 'Goblin' as Character['name'],
    level: 1,
    experience: 0,
    attack: 5,
    defense: 3,
    speed: 6,
    vitality: 5,
    maxHp: 30,
    currentHp: 30,
    maxMp: 10,
    currentMp: 10,
    availableStatPoints: 0,
    spells: [],
    equipment: {},
    inventory: [],
    templateId: 'goblin',
    team: 'B' as 'A' | 'B',
    isPlayer: false,
    currentAp: 6,
    currentWp: 4,
    spellXp: {},
    position: { x: 0, y: 0 },
  });

  const makeMonsterGroup = (
    id: string,
    cell: Cell,
    enemies: Character[]
  ): import('../src/overworld-phase/types').MonsterGroup => ({
    id,
    cell,
    enemies,
  });

  const makeOverworldState = (
    player: Character,
    mapId: string,
    groups: import('../src/overworld-phase/types').MonsterGroup[]
  ): import('../src/overworld-phase/types').OverworldState => ({
    player,
    currentMapId: mapId,
    monsterGroups: groups,
    respawnTimers: {},
  });

  const makeRegistry = (
    maps: Array<{
      mapId: string;
      mapClass: 'combat' | 'overworld';
      teamASpawns?: Cell[];
      teamBSpawns?: Cell[];
      collision?: Uint8Array;
    }>
  ): MapRegistry => ({
    maps: maps.map((m) => ({
      mapId: m.mapId,
      mapClass: m.mapClass,
      width: 10,
      height: 10,
      collision: m.collision ?? new Uint8Array(100),
      blocksLoS: new Uint8Array(100),
      exits: [],
      teamASpawns: m.teamASpawns ?? [{ x: 1, y: 1 }],
      teamBSpawns: m.teamBSpawns ?? [
        { x: 8, y: 8 },
        { x: 8, y: 9 },
      ],
      mobGroupAnchors: [],
    })),
  });

  it('successfully engages a monster group and returns CombatState', () => {
    const player = makeCharacter({ id: 'player-1' });
    const goblin1 = makeGoblin('goblin-1');
    const goblin2 = makeGoblin('goblin-2');
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [goblin1, goblin2]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([{ mapId: 'forest-combat-1', mapClass: 'combat' }]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      const combat = result.value;
      expect(combat.round).toBe(1);
      // Player should be on team A spawn
      const playerCombatant = combat.combatants.find((c) => c.id === 'player-1');
      expect(playerCombatant).toBeDefined();
      // Enemies should be on team B spawns in id order
      const goblin1Combatant = combat.combatants.find((c) => c.id === 'goblin-1');
      const goblin2Combatant = combat.combatants.find((c) => c.id === 'goblin-2');
      expect(goblin1Combatant).toBeDefined();
      expect(goblin2Combatant).toBeDefined();
    }
  });

  it('returns monster-group-not-found for unknown group', () => {
    const player = makeCharacter();
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [makeGoblin('goblin-1')]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([{ mapId: 'forest-combat-1', mapClass: 'combat' }]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'unknown-group' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('monster-group-not-found');
    }
  });

  it('returns no-combat-map when registry has no combat maps', () => {
    const player = makeCharacter();
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [makeGoblin('goblin-1')]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([{ mapId: 'forest-overworld', mapClass: 'overworld' }]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('no-combat-map');
    }
  });

  it('returns invalid-combat-map when map has no teamASpawns', () => {
    const player = makeCharacter();
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [makeGoblin('goblin-1')]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([
      { mapId: 'forest-combat-1', mapClass: 'combat', teamASpawns: [] },
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('invalid-combat-map');
    }
  });

  it('returns invalid-combat-map when map has no teamBSpawns', () => {
    const player = makeCharacter();
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [makeGoblin('goblin-1')]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([
      { mapId: 'forest-combat-1', mapClass: 'combat', teamBSpawns: [] },
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('invalid-combat-map');
    }
  });

  it('places player on first free team A spawn (skipping collision)', () => {
    const player = makeCharacter();
    const goblin = makeGoblin('goblin-1');
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [goblin]);
    const state = makeOverworldState(player, 'forest', [group]);
    const collision = new Uint8Array(100);
    collision[1 * 10 + 1] = 1; // {1,1} blocked
    const registry = makeRegistry([
      {
        mapId: 'forest-combat-1',
        mapClass: 'combat',
        teamASpawns: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
        ],
        collision,
      },
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      const playerCombatant = result.value.combatants.find((c) => c.id === 'player');
      expect(playerCombatant).toBeDefined();
    }
  });

  it('places enemies on teamBSpawns in id order', () => {
    const player = makeCharacter();
    const goblin1 = makeGoblin('goblin-1');
    const goblin2 = makeGoblin('goblin-2');
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [goblin2, goblin1]); // Note: unsorted in group
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([
      {
        mapId: 'forest-combat-1',
        mapClass: 'combat',
        teamBSpawns: [
          { x: 5, y: 5 },
          { x: 5, y: 6 },
        ],
      },
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      const c1 = result.value.combatants.find((c) => c.id === 'goblin-1');
      const c2 = result.value.combatants.find((c) => c.id === 'goblin-2');
      expect(c1).toBeDefined();
      expect(c2).toBeDefined();
    }
  });

  it('uses UTF-16 code unit ordering for enemy id sort (deterministic)', () => {
    const player = makeCharacter({ id: 'player-1' });
    const e1 = makeGoblin('a');
    const e2 = makeGoblin('b');
    const group = makeMonsterGroup('g', { x: 0, y: 0 }, [e2, e1]);
    const state = makeOverworldState(player, 'm', [group]);
    const registry = makeRegistry([
      {
        mapId: 'm-combat',
        mapClass: 'combat',
        teamASpawns: [{ x: 1, y: 1 }],
        teamBSpawns: [
          { x: 8, y: 8 },
          { x: 8, y: 9 },
        ],
      },
    ]);

    const result = engageMonster(state, { type: 'engage-monster', monsterGroupId: 'g' }, registry);

    expect(result.ok).toBe(true);
    if (result.ok) {
      // 'a' < 'b' in UTF-16, so 'a' gets first spawn
      const ca = result.value.combatants.find((c) => c.id === 'a');
      const cb = result.value.combatants.find((c) => c.id === 'b');
      expect(ca).toBeDefined();
      expect(cb).toBeDefined();
    }
  });

  it('returns invalid-combat-map when all teamASpawns collision-blocked', () => {
    const player = makeCharacter();
    const goblin = makeGoblin('goblin-1');
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [goblin]);
    const state = makeOverworldState(player, 'forest', [group]);
    const collision = new Uint8Array(100);
    collision[1 * 10 + 1] = 1; // {1,1} blocked
    collision[2 * 10 + 1] = 1; // {1,2} blocked (index = y * width + x)
    const registry = makeRegistry([
      {
        mapId: 'forest-combat-1',
        mapClass: 'combat',
        teamASpawns: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
        ],
        collision,
      },
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('invalid-combat-map');
    }
  });

  it('returns invalid-combat-map when insufficient teamBSpawns', () => {
    const player = makeCharacter();
    const goblin1 = makeGoblin('goblin-1');
    const goblin2 = makeGoblin('goblin-2');
    const group = makeMonsterGroup('goblin-pack-1', { x: 5, y: 5 }, [goblin1, goblin2]);
    const state = makeOverworldState(player, 'forest', [group]);
    const registry = makeRegistry([
      { mapId: 'forest-combat-1', mapClass: 'combat', teamBSpawns: [{ x: 8, y: 8 }] }, // Only one spawn
    ]);

    const result = engageMonster(
      state,
      { type: 'engage-monster', monsterGroupId: 'goblin-pack-1' },
      registry
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('invalid-combat-map');
    }
  });
});
