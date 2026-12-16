/**
 * Overworld state unit tests — OpenSpec change `suf-10-see-monster-groups-map`.
 *
 * Self-contained: builds overworld/combat maps, player and monster template map
 * from the two remaining world fixtures (`mob-group-parsing.json` and
 * `monster-templates.json`). No legacy fixture dependencies.
 */

import { describe, expect, it } from 'vitest';
import type { Character } from '../src/character/character';
import type { Cell } from '../src/grid/cell';
import type { MapRegistry } from '../src/map/tiled';
import type { MapRules } from '../src/map/types';
import type { MonsterTemplate } from '../src/monsters/templates';
import type { OverworldState } from '../src/world';
import { createCharacter } from '../src/character/creation';
import { createMapRegistry, parseTiledMap } from '../src/map/tiled';
import {
  advanceOverworldTurn,
  createOverworldState,
  engageMobGroup,
  isMobGroupAvailable,
  queryMobGroups,
  selectSpawnCandidates,
} from '../src/world';

const mobGroupParsingFixture = await import('../../../fixtures/world/mob-group-parsing.json', {
  with: { type: 'json' },
});
const monsterTemplatesFixture = await import('../../../fixtures/world/monster-templates.json', {
  with: { type: 'json' },
});

const fixtureCase = mobGroupParsingFixture.default.cases.find(
  (c: { id: string }) => c.id === 'valid-overworld-map-with-mob-groups'
);
if (!fixtureCase) {
  throw new Error('Fixture case not found: valid-overworld-map-with-mob-groups');
}
const mapFixtureInput = fixtureCase.input as Record<string, unknown>;

// Fills every tilelayer's data with width*height zeros so the parser's
// data.length === width * height check passes.
function buildMapInputWithData(fixtureInput: Record<string, unknown>): Record<string, unknown> {
  const width = fixtureInput.width as number;
  const height = fixtureInput.height as number;
  const emptyData = new Array(width * height).fill(0);
  const layers = (fixtureInput.layers as Array<Record<string, unknown>>).map((layer) => ({
    ...layer,
    data: emptyData,
  }));
  return { ...fixtureInput, layers };
}

function buildMonsterTemplates(): Map<string, MonsterTemplate> {
  const templates = new Map<string, MonsterTemplate>();
  for (const templateCase of monsterTemplatesFixture.default.cases) {
    const expected = templateCase.expected as unknown as Record<string, unknown>;
    if (expected.ok === false) continue;
    templates.set(expected.id as string, {
      id: expected.id as string,
      level: expected.level as number,
      stats: expected.stats as MonsterTemplate['stats'],
      spells: expected.spells as readonly string[],
    });
  }
  return templates;
}

function buildCollision(width: number, height: number, blockedIndices: number[] = []): Uint8Array {
  const collision = new Uint8Array(width * height);
  for (const index of blockedIndices) {
    collision[index] = 1;
  }
  return collision;
}

function createCombatMapRules(
  mapId: string,
  teamASpawns: Cell[],
  teamBSpawns: Cell[],
  width = 10,
  height = 10
): MapRules {
  return {
    mapId,
    mapClass: 'combat',
    width,
    height,
    collision: buildCollision(width, height),
    blocksLoS: new Uint8Array(width * height),
    exits: [],
    teamASpawns,
    teamBSpawns,
    mobGroupAnchors: [],
  };
}

function parseOverworldMapRules(): MapRules {
  const result = parseTiledMap(buildMapInputWithData(mapFixtureInput));
  if (!result.ok) {
    throw new Error('parseTiledMap failed');
  }
  // The fixture exit points at 'forest', which is not registered in these tests.
  return { ...result.value, exits: [] };
}

function buildPlayer(): Character {
  const result = createCharacter('Hero');
  if (!result.ok) {
    throw new Error(`createCharacter failed: ${result.error}`);
  }
  return result.value;
}

function buildRegistry(maps: readonly MapRules[]): MapRegistry {
  const result = createMapRegistry(maps);
  if (!result.ok) {
    throw new Error(`createMapRegistry failed: ${result.error.code}`);
  }
  return result.value;
}

function buildOverworldState(
  mapRules: MapRules,
  player: Character,
  templates: Map<string, MonsterTemplate>
): OverworldState {
  const result = createOverworldState(mapRules, player, templates);
  if (!result.ok) {
    throw new Error(`createOverworldState failed: ${result.error}`);
  }
  return result.value;
}

const monsterTemplatesMap = buildMonsterTemplates();
const overworldMap = parseOverworldMapRules();

function buildArenaRegistry(): MapRegistry {
  const combatMap = createCombatMapRules('arena-01', [{ x: 1, y: 1 }], [{ x: 8, y: 8 }]);
  return buildRegistry([overworldMap, combatMap]);
}

describe('parseTiledMap — valid overworld map with mob groups', () => {
  it('parses the fixture case into a MapRules with two mob group anchors', () => {
    const result = parseTiledMap(buildMapInputWithData(mapFixtureInput));
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('parseTiledMap failed');
    }

    const mapRules = result.value;
    expect(mapRules.mapId).toBe('overworld-01');
    expect(mapRules.mapClass).toBe('overworld');
    expect(mapRules.mobGroupAnchors.length).toBe(2);

    expect(mapRules.mobGroupAnchors).toEqual([
      {
        cell: { x: 1, y: 2 },
        groupId: 'goblin-camp',
        monsterTemplateIds: ['goblin', 'goblin-archer'],
        respawnTurns: 5,
        direction: 'S',
      },
      {
        cell: { x: 6, y: 3 },
        groupId: 'orc-patrol',
        monsterTemplateIds: ['orc'],
        respawnTurns: 8,
        direction: 'E',
      },
    ]);
  });
});

describe('createOverworldState', () => {
  it('builds monster groups with deterministic enemies and zeroed timers', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);

    expect(state.currentMapId).toBe('overworld-01');
    expect(state.monsterGroups.length).toBe(2);
    expect(state.respawnTimers).toEqual({ 'goblin-camp': 0, 'orc-patrol': 0 });

    const goblinCamp = state.monsterGroups.find((group) => group.id === 'goblin-camp');
    expect(goblinCamp).toBeDefined();
    expect(goblinCamp?.enemies.length).toBe(2);
    expect(goblinCamp?.enemies.map((enemy) => enemy.id)).toEqual([
      'goblin-camp-0',
      'goblin-camp-1',
    ]);
    expect(goblinCamp?.enemies.map((enemy) => enemy.templateId)).toEqual([
      'goblin',
      'goblin-archer',
    ]);
    expect(goblinCamp?.enemies.map((enemy) => enemy.team)).toEqual(['B', 'B']);
    expect(goblinCamp?.enemies.map((enemy) => enemy.isPlayer)).toEqual([false, false]);

    const orcPatrol = state.monsterGroups.find((group) => group.id === 'orc-patrol');
    expect(orcPatrol).toBeDefined();
    expect(orcPatrol?.enemies.length).toBe(1);
    expect(orcPatrol?.enemies[0]?.id).toBe('orc-patrol-0');
    expect(orcPatrol?.enemies[0]?.templateId).toBe('orc');
  });

  it('returns an error envelope when an anchor references an unknown template', () => {
    const player = buildPlayer();
    const badMap: MapRules = {
      ...overworldMap,
      mobGroupAnchors: [
        {
          cell: { x: 1, y: 2 },
          groupId: 'bad-group',
          monsterTemplateIds: ['unknown-template'],
          respawnTurns: 5,
          direction: 'S',
        },
      ],
    };

    const result = createOverworldState(badMap, player, monsterTemplatesMap);
    expect(result).toEqual({ ok: false, error: 'unknown-monster-template' });
  });

  it('returns no monster groups when the map has no anchors', () => {
    const player = buildPlayer();
    const emptyMap: MapRules = { ...overworldMap, mobGroupAnchors: [] };

    const state = buildOverworldState(emptyMap, player, monsterTemplatesMap);
    expect(state.monsterGroups).toEqual([]);
  });

  it('sorts monster groups by (y, x) regardless of anchor order', () => {
    const player = buildPlayer();
    const unsortedMap: MapRules = {
      ...overworldMap,
      mobGroupAnchors: [...overworldMap.mobGroupAnchors].reverse(),
    };

    const state = buildOverworldState(unsortedMap, player, monsterTemplatesMap);
    expect(state.monsterGroups.map((group) => group.id)).toEqual(['goblin-camp', 'orc-patrol']);
  });

  it('instantiates enemies from the injected catalog, not the global one', () => {
    const player = buildPlayer();
    const baseTemplate = monsterTemplatesMap.get('goblin');
    if (!baseTemplate) {
      throw new Error('Missing goblin template in fixture catalog');
    }
    const customTemplate: MonsterTemplate = {
      id: 'test-mob',
      level: 3,
      stats: { ...baseTemplate.stats },
      spells: ['spell-strike'],
    };
    const injectedCatalog = new Map<string, MonsterTemplate>([['test-mob', customTemplate]]);
    const customMap: MapRules = {
      ...overworldMap,
      mobGroupAnchors: [
        {
          cell: { x: 4, y: 4 },
          groupId: 'custom-group',
          monsterTemplateIds: ['test-mob'],
          respawnTurns: 3,
          direction: 'S',
        },
      ],
    };

    const result = createOverworldState(customMap, player, injectedCatalog);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`createOverworldState failed: ${result.error}`);
    }
    expect(result.value.monsterGroups[0]?.enemies[0]?.templateId).toBe('test-mob');
  });
});

describe('queryMobGroups', () => {
  it('returns views sorted by (y, x) with template ids derived from enemies', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);

    const views = queryMobGroups(state, 'overworld-01');
    expect(views.length).toBe(2);

    const goblinView = views[0];
    expect(goblinView).toBeDefined();
    expect(goblinView?.groupId).toBe('goblin-camp');
    expect(goblinView?.cell).toEqual({ x: 1, y: 2 });
    expect(goblinView?.available).toBe(true);
    expect(goblinView?.respawnTurnsRemaining).toBeNull();
    expect(goblinView?.monsterTemplateIds).toEqual(['goblin', 'goblin-archer']);

    const orcView = views[1];
    expect(orcView).toBeDefined();
    expect(orcView?.groupId).toBe('orc-patrol');
    expect(orcView?.cell).toEqual({ x: 6, y: 3 });
    expect(orcView?.available).toBe(true);
    expect(orcView?.respawnTurnsRemaining).toBeNull();
    expect(orcView?.monsterTemplateIds).toEqual(['orc']);
  });

  it('returns no views for a map other than the current map', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);

    expect(queryMobGroups(state, 'overworld-02')).toEqual([]);
  });

  it('exposes a positive respawnTurnsRemaining for an engaged group', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);

    const engaged = engageMobGroup(
      state,
      'overworld-01',
      'goblin-camp',
      player,
      buildArenaRegistry()
    );
    expect(engaged.result.ok).toBe(true);

    const goblinView = queryMobGroups(engaged.state, 'overworld-01').find(
      (view) => view.groupId === 'goblin-camp'
    );
    expect(goblinView?.available).toBe(false);
    expect(goblinView?.respawnTurnsRemaining).toBe(5);
  });

  it('tracks independent respawn timers per group', () => {
    const player = buildPlayer();
    const base = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    let state: OverworldState = {
      ...base,
      respawnTimers: Object.freeze({ 'goblin-camp': 2, 'orc-patrol': 4 }),
    };

    state = advanceOverworldTurn(state).state;
    state = advanceOverworldTurn(state).state;

    const views = queryMobGroups(state, 'overworld-01');
    const goblinView = views.find((view) => view.groupId === 'goblin-camp');
    const orcView = views.find((view) => view.groupId === 'orc-patrol');
    expect(goblinView?.available).toBe(true);
    expect(goblinView?.respawnTurnsRemaining).toBeNull();
    expect(orcView?.available).toBe(false);
    expect(orcView?.respawnTurnsRemaining).toBe(2);
  });
});

describe('isMobGroupAvailable', () => {
  it('reports availability for known groups and false for unknown groups', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);

    expect(isMobGroupAvailable(state, 'goblin-camp')).toBe(true);
    expect(isMobGroupAvailable(state, 'unknown')).toBe(false);
  });
});

describe('engageMobGroup — success', () => {
  it('resolves the first combat map in the registry and sets the respawn timer', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const registry = buildArenaRegistry();

    const result = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);

    expect(result.result.ok).toBe(true);
    if (!result.result.ok) {
      throw new Error(`engageMobGroup failed: ${result.result.error}`);
    }

    const value = result.result.value;
    expect(value.combatMapId).toBe('arena-01');
    expect(value.spawnCandidates.length).toBeGreaterThan(0);
    expect(value.playerStartCell).toEqual({ x: 1, y: 1 });

    expect(result.events.length).toBe(1);
    const event = result.events[0];
    expect(event?.type).toBe('MobGroupEngaged');
    if (event?.type !== 'MobGroupEngaged') {
      throw new Error('Expected MobGroupEngaged event');
    }
    expect(event.mapId).toBe('overworld-01');
    expect(event.groupId).toBe('goblin-camp');
    expect(event.combatMapId).toBe('arena-01');
    expect(event.playerCharacterId).toBe(player.id);
    expect(event.spawnCandidates).toEqual(value.spawnCandidates);

    expect(result.state.respawnTimers['goblin-camp']).toBe(5);
    expect(result.state.respawnTimers['orc-patrol']).toBe(0);
    expect(isMobGroupAvailable(result.state, 'goblin-camp')).toBe(false);
    // Input state is untouched.
    expect(state.respawnTimers['goblin-camp']).toBe(0);
  });
});

describe('engageMobGroup — error envelopes', () => {
  it('returns mob-group-not-found for an unknown group id', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const result = engageMobGroup(
      state,
      'overworld-01',
      'unknown-group',
      player,
      buildArenaRegistry()
    );

    expect(result.result).toEqual({ ok: false, error: 'mob-group-not-found' });
    expect(result.events).toEqual([]);
    expect(result.state).toBe(state);
  });

  it('returns mob-group-unavailable while the respawn timer is active', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const registry = buildArenaRegistry();

    const first = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    expect(first.result.ok).toBe(true);

    const second = engageMobGroup(first.state, 'overworld-01', 'goblin-camp', player, registry);
    expect(second.result).toEqual({ ok: false, error: 'mob-group-unavailable' });
    expect(second.events).toEqual([]);
  });

  it('returns combat-map-not-found when the registry has no combat map', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const registry = buildRegistry([overworldMap]);

    const result = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    expect(result.result).toEqual({ ok: false, error: 'combat-map-not-found' });
    expect(result.events).toEqual([]);
  });

  it('returns player-defeated when the player has no HP', () => {
    const player = buildPlayer();
    const defeatedPlayer: Character = { ...player, currentHp: 0 };
    const state = buildOverworldState(overworldMap, defeatedPlayer, monsterTemplatesMap);

    const result = engageMobGroup(
      state,
      'overworld-01',
      'goblin-camp',
      defeatedPlayer,
      buildArenaRegistry()
    );
    expect(result.result).toEqual({ ok: false, error: 'player-defeated' });
    expect(result.events).toEqual([]);
  });

  it('returns no-spawn-candidates when the combat map has no team A spawns', () => {
    const player = buildPlayer();
    const state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const combatMap = createCombatMapRules('arena-empty', [], [{ x: 8, y: 8 }]);
    const registry = buildRegistry([overworldMap, combatMap]);

    const result = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    expect(result.result).toEqual({ ok: false, error: 'no-spawn-candidates' });
    expect(result.events).toEqual([]);
  });
});

describe('advanceOverworldTurn', () => {
  it('decrements active timers to zero, emits one event, and preserves enemies', () => {
    const player = buildPlayer();
    let state = buildOverworldState(overworldMap, player, monsterTemplatesMap);
    const registry = buildArenaRegistry();

    const engaged = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    if (!engaged.result.ok) {
      throw new Error(`engageMobGroup failed: ${engaged.result.error}`);
    }
    state = engaged.state;
    expect(state.respawnTimers['goblin-camp']).toBe(5);

    const engagedState = state;
    const enemiesBefore = state.monsterGroups.map((group) => [...group.enemies]);

    const expectedTimers = [4, 3, 2, 1, 0] as const;
    for (const expected of expectedTimers) {
      const step = advanceOverworldTurn(state);
      state = step.state;

      expect(state.respawnTimers['goblin-camp']).toBe(expected);
      expect(state.respawnTimers['orc-patrol']).toBe(0);

      if (expected > 0) {
        expect(step.events).toEqual([]);
      } else {
        expect(step.events.length).toBe(1);
        expect(step.events[0]).toEqual({
          type: 'OverworldStateChanged',
          mapId: 'overworld-01',
          groupId: 'goblin-camp',
        });
      }
    }

    expect(state.respawnTimers).toEqual({ 'goblin-camp': 0, 'orc-patrol': 0 });
    expect(isMobGroupAvailable(state, 'goblin-camp')).toBe(true);

    // The input state is not mutated by any advance.
    expect(engagedState.respawnTimers['goblin-camp']).toBe(5);

    // Enemy characters are preserved unchanged across all advances.
    expect(state.monsterGroups.map((group) => [...group.enemies])).toEqual(enemiesBefore);
  });
});

describe('selectSpawnCandidates', () => {
  it('sorts by (y, x) ascending and clamps to the requested count', () => {
    const combatMap = createCombatMapRules(
      'arena-spawns',
      [
        { x: 2, y: 1 },
        { x: 1, y: 2 },
        { x: 1, y: 1 },
      ],
      []
    );

    expect(selectSpawnCandidates(combatMap, 3)).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
    ]);
    expect(selectSpawnCandidates(combatMap, 1)).toEqual([{ x: 1, y: 1 }]);
  });

  it('filters collision-blocked cells before sorting', () => {
    const spawnCombatMap = createCombatMapRules(
      'arena-spawns',
      [
        { x: 3, y: 1 },
        { x: 1, y: 2 },
        { x: 5, y: 0 },
      ],
      []
    );
    const combatMap: MapRules = {
      ...spawnCombatMap,
      // index = y * width + x = 0 * 10 + 5 blocks (5, 0).
      collision: buildCollision(10, 10, [5]),
    };

    expect(selectSpawnCandidates(combatMap, 3)).toEqual([
      { x: 3, y: 1 },
      { x: 1, y: 2 },
    ]);
  });
});
