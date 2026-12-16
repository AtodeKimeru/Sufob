/**
 * Headless simulation playtest — OpenSpec change `suf-10-see-monster-groups-map` slice 9.1
 *
 * Exercises the full overworld flow end-to-end:
 * 1. parseTiledMap (map with mobGroupAnchors)
 * 2. createMapRegistry
 * 3. player Character via createCharacter
 * 4. monsterTemplates Map from fixture / module
 * 5. createOverworldState (verify { ok: true, value })
 * 6. queryMobGroups (verify monsterTemplateIds from enemies)
 * 7. engageMobGroup (verify success envelope + group unavailable)
 * 8. advanceOverworldTurn (verify timer decrements)
 * 9. verify events emitted
 */

import { describe, it, expect } from 'vitest';
import type { Cell } from '../src/grid/cell';
import type { MapRules } from '../src/map/types';
import type { OverworldState, MobGroupView, OverworldEvent } from '../src/world/events/types';
import type { Character } from '../src/character/character';
import type { MonsterTemplate } from '../src/monsters/templates';
import { parseTiledMap, createMapRegistry } from '../src/map/tiled';
import { createCharacter } from '../src/character/creation';
import { monsterTemplates, getMonsterTemplate } from '../src/monsters/templates';
import { createOverworldState } from '../src/world/create-overworld-state';
import { queryMobGroups } from '../src/world/query-mob-groups';
import { engageMobGroup } from '../src/world/engage-mob-group';
import { advanceOverworldTurn } from '../src/world/advance-overworld-turn';
import { isMobGroupAvailable } from '../src/world/is-mob-group-available';

// Import fixtures
const mobGroupParsingFixture = await import('../../../fixtures/world/mob-group-parsing.json', {
  with: { type: 'json' },
});

// Find the valid overworld map with mob groups fixture case
const overworldMapWithMobGroups = mobGroupParsingFixture.default.cases.find(
  (c: Record<string, unknown>) => c.id === 'valid-overworld-map-with-mob-groups'
);

// Assert fixture case is present (TDD: this test depends on the fixture)
expect(overworldMapWithMobGroups).toBeDefined();
const mapFixtureInput = overworldMapWithMobGroups!.input as Record<string, unknown>;

// Helper that fills each tilelayer's data with width*height zeros so
// parseLayerData's data.length === width * height check passes.
function buildMapInputWithData(fixtureInput: Record<string, unknown>): Record<string, unknown> {
  const width = fixtureInput.width as number;
  const height = fixtureInput.height as number;
  const cellCount = width * height;
  const emptyData = new Array(cellCount).fill(0);
  const layers = (fixtureInput.layers as Array<Record<string, unknown>>).map((layer) => ({
    ...layer,
    data: emptyData,
  }));
  return { ...fixtureInput, layers };
}

// Helper to build collision array
function buildCollision(width: number, height: number, blockedIndices: number[] = []): Uint8Array {
  const collision = new Uint8Array(width * height);
  for (const idx of blockedIndices) {
    collision[idx] = 1;
  }
  return collision;
}

// Helper to create a combat map rules for the arena referenced by mob group anchors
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

describe('Headless simulation playtest — full overworld flow (slice 9.1)', () => {
  it('executes complete overworld flow: parse → registry → state → query → engage → advance → verify events', () => {
    // ============================================================
    // STEP 1: parseTiledMap (map with mobGroupAnchors)
    // ============================================================
    const parseResult = parseTiledMap(buildMapInputWithData(mapFixtureInput));
    expect(parseResult.ok).toBe(true);
    if (!parseResult.ok) {
      throw new Error('parseTiledMap failed');
    }

    const mapRules: MapRules = parseResult.value;
    expect(mapRules.mapId).toBe('overworld-01');
    expect(mapRules.mapClass).toBe('overworld');
    expect(mapRules.mobGroupAnchors.length).toBe(2);

    // Verify the two mob group anchors from fixture
    const goblinCampAnchor = mapRules.mobGroupAnchors.find((a) => a.groupId === 'goblin-camp');
    const orcPatrolAnchor = mapRules.mobGroupAnchors.find((a) => a.groupId === 'orc-patrol');
    expect(goblinCampAnchor).toBeDefined();
    expect(orcPatrolAnchor).toBeDefined();
    expect(goblinCampAnchor!.monsterTemplateIds).toEqual(['goblin', 'goblin-archer']);
    expect(orcPatrolAnchor!.monsterTemplateIds).toEqual(['orc']);
    expect(goblinCampAnchor!.respawnTurns).toBe(5);
    expect(orcPatrolAnchor!.respawnTurns).toBe(8);

    // ============================================================
    // STEP 2: createMapRegistry (needs both overworld and combat maps)
    // ============================================================
    const combatMap = createCombatMapRules('arena-01', [{ x: 1, y: 1 }], [{ x: 8, y: 8 }]);
    const registryResult = createMapRegistry([{ ...mapRules, exits: [] }, combatMap]);
    expect(registryResult.ok).toBe(true);
    if (!registryResult.ok) {
      throw new Error('createMapRegistry failed');
    }

    const registry = registryResult.value;
    expect(registry.has('overworld-01')).toBe(true);
    expect(registry.has('arena-01')).toBe(true);

    // ============================================================
    // STEP 3: player Character via createCharacter
    // ============================================================
    const playerResult = createCharacter('Hero');
    expect(playerResult.ok).toBe(true);
    if (!playerResult.ok) {
      throw new Error('createCharacter failed');
    }

    const player: Character = playerResult.value;
    expect(player.id).toBe('char-0001');
    expect(player.name).toBe('Hero');
    expect(player.isPlayer).toBe(true);
    expect(player.team).toBe('A');
    expect(player.currentHp).toBeGreaterThan(0);

    // ============================================================
    // STEP 4: monsterTemplates Map from module
    // ============================================================
    expect(monsterTemplates.has('goblin')).toBe(true);
    expect(monsterTemplates.has('goblin-archer')).toBe(true);
    expect(monsterTemplates.has('orc')).toBe(true);
    expect(monsterTemplates.has('slime')).toBe(true);

    // Verify template data matches fixture expectations
    const goblinTemplate: MonsterTemplate | undefined = getMonsterTemplate('goblin');
    const goblinArcherTemplate: MonsterTemplate | undefined = getMonsterTemplate('goblin-archer');
    const orcTemplate: MonsterTemplate | undefined = getMonsterTemplate('orc');
    expect(goblinTemplate).toBeDefined();
    expect(goblinArcherTemplate).toBeDefined();
    expect(orcTemplate).toBeDefined();

    // ============================================================
    // STEP 5: createOverworldState (verify { ok: true, value })
    // ============================================================
    const overworldStateResult = createOverworldState(mapRules, player, monsterTemplates);
    expect(overworldStateResult.ok).toBe(true);
    if (!overworldStateResult.ok) {
      throw new Error('createOverworldState failed');
    }

    let overworldState: OverworldState = overworldStateResult.value;
    expect(overworldState.currentMapId).toBe('overworld-01');
    expect(overworldState.player.id).toBe('char-0001');
    expect(overworldState.monsterGroups.length).toBe(2);
    expect(overworldState.respawnTimers['goblin-camp']).toBe(0);
    expect(overworldState.respawnTimers['orc-patrol']).toBe(0);

    // Verify monster groups have enemies constructed from templates
    const goblinGroup = overworldState.monsterGroups.find((g) => g.id === 'goblin-camp');
    const orcGroup = overworldState.monsterGroups.find((g) => g.id === 'orc-patrol');
    expect(goblinGroup).toBeDefined();
    expect(orcGroup).toBeDefined();
    expect(goblinGroup!.enemies.length).toBe(2); // goblin + goblin-archer
    expect(orcGroup!.enemies.length).toBe(1); // orc

    // Verify enemy templateIds are propagated (noUncheckedIndexedAccess: use ! for [0])
    const goblinEnemy0 = goblinGroup!.enemies[0]!;
    const goblinEnemy1 = goblinGroup!.enemies[1]!;
    const orcEnemy0 = orcGroup!.enemies[0]!;
    expect(goblinEnemy0.templateId).toBe('goblin');
    expect(goblinEnemy1.templateId).toBe('goblin-archer');
    expect(orcEnemy0.templateId).toBe('orc');

    // ============================================================
    // STEP 6: queryMobGroups (verify monsterTemplateIds from enemies)
    // ============================================================
    const mobGroupViews: readonly MobGroupView[] = queryMobGroups(overworldState, 'overworld-01');
    expect(mobGroupViews.length).toBe(2);

    // Should be sorted by y then x
    expect(mobGroupViews[0]!.groupId).toBe('goblin-camp');
    expect(mobGroupViews[0]!.cell).toEqual({ x: 1, y: 2 });
    expect(mobGroupViews[0]!.available).toBe(true);
    expect(mobGroupViews[0]!.respawnTurnsRemaining).toBeNull();
    expect(mobGroupViews[0]!.monsterTemplateIds).toEqual(['goblin', 'goblin-archer']);

    expect(mobGroupViews[1]!.groupId).toBe('orc-patrol');
    expect(mobGroupViews[1]!.cell).toEqual({ x: 6, y: 3 });
    expect(mobGroupViews[1]!.available).toBe(true);
    expect(mobGroupViews[1]!.respawnTurnsRemaining).toBeNull();
    expect(mobGroupViews[1]!.monsterTemplateIds).toEqual(['orc']);

    // Verify isMobGroupAvailable matches query results
    expect(isMobGroupAvailable(overworldState, 'goblin-camp')).toBe(true);
    expect(isMobGroupAvailable(overworldState, 'orc-patrol')).toBe(true);
    expect(isMobGroupAvailable(overworldState, 'unknown')).toBe(false);

    // ============================================================
    // STEP 7: engageMobGroup (verify success envelope + group unavailable)
    // ============================================================
    // Engage the goblin-camp group
    const engageResult = engageMobGroup(
      overworldState,
      'overworld-01',
      'goblin-camp',
      player,
      registry
    );

    // Verify success envelope
    expect(engageResult.result.ok).toBe(true);
    if (!engageResult.result.ok) {
      throw new Error('engageMobGroup failed');
    }

    const engageValue = engageResult.result.value;
    expect(engageValue.combatMapId).toBe('arena-01');
    expect(Array.isArray(engageValue.spawnCandidates)).toBe(true);
    expect(engageValue.spawnCandidates.length).toBeGreaterThan(0);
    expect(engageValue.playerStartCell).toEqual({ x: 1, y: 1 });

    // Verify events emitted
    expect(engageResult.events.length).toBe(1);
    expect(engageResult.events[0]!.type).toBe('MobGroupEngaged');
    const engagedEvent = engageResult.events[0] as OverworldEvent & {
      type: 'MobGroupEngaged';
    };
    expect(engagedEvent.mapId).toBe('overworld-01');
    expect(engagedEvent.groupId).toBe('goblin-camp');
    expect(engagedEvent.combatMapId).toBe('arena-01');
    expect(engagedEvent.playerCharacterId).toBe(player.id);
    expect(Array.isArray(engagedEvent.spawnCandidates)).toBe(true);

    // Update state to the new state returned by engageMobGroup
    overworldState = engageResult.state;

    // Verify group is now unavailable (respawn timer set)
    expect(overworldState.respawnTimers['goblin-camp']).toBe(5); // respawnTurns from anchor
    expect(overworldState.respawnTimers['orc-patrol']).toBe(0); // unchanged
    expect(isMobGroupAvailable(overworldState, 'goblin-camp')).toBe(false);
    expect(isMobGroupAvailable(overworldState, 'orc-patrol')).toBe(true);

    // Verify queryMobGroups now shows goblin-camp as unavailable
    const viewsAfterEngage = queryMobGroups(overworldState, 'overworld-01');
    const goblinView = viewsAfterEngage.find((v) => v.groupId === 'goblin-camp');
    const orcView = viewsAfterEngage.find((v) => v.groupId === 'orc-patrol');
    expect(goblinView!.available).toBe(false);
    expect(goblinView!.respawnTurnsRemaining).toBe(5);
    expect(orcView!.available).toBe(true);
    expect(orcView!.respawnTurnsRemaining).toBeNull();

    // ============================================================
    // STEP 8: advanceOverworldTurn (verify timer decrements)
    // ============================================================
    // First turn advance: timer should go from 5 to 4
    let advanceResult = advanceOverworldTurn(overworldState);
    overworldState = advanceResult.state;

    expect(overworldState.respawnTimers['goblin-camp']).toBe(4);
    expect(overworldState.respawnTimers['orc-patrol']).toBe(0);

    // No OverworldStateChanged event yet (timer not at 0)
    expect(advanceResult.events.length).toBe(0);

    // Advance 3 more turns: 4 → 3 → 2 → 1
    advanceResult = advanceOverworldTurn(overworldState);
    overworldState = advanceResult.state;
    expect(overworldState.respawnTimers['goblin-camp']).toBe(3);

    advanceResult = advanceOverworldTurn(overworldState);
    overworldState = advanceResult.state;
    expect(overworldState.respawnTimers['goblin-camp']).toBe(2);

    advanceResult = advanceOverworldTurn(overworldState);
    overworldState = advanceResult.state;
    expect(overworldState.respawnTimers['goblin-camp']).toBe(1);

    // Final advance: timer goes from 1 → 0, should emit OverworldStateChanged
    advanceResult = advanceOverworldTurn(overworldState);
    overworldState = advanceResult.state;

    expect(overworldState.respawnTimers['goblin-camp']).toBe(0);
    expect(isMobGroupAvailable(overworldState, 'goblin-camp')).toBe(true);

    // Verify OverworldStateChanged event emitted
    expect(advanceResult.events.length).toBe(1);
    expect(advanceResult.events[0]!.type).toBe('OverworldStateChanged');
    const stateChangedEvent = advanceResult.events[0] as OverworldEvent & {
      type: 'OverworldStateChanged';
    };
    expect(stateChangedEvent.mapId).toBe('overworld-01');
    expect(stateChangedEvent.groupId).toBe('goblin-camp');

    // Verify queryMobGroups now shows goblin-camp as available again
    const viewsAfterRespawn = queryMobGroups(overworldState, 'overworld-01');
    const goblinViewAfter = viewsAfterRespawn.find((v) => v.groupId === 'goblin-camp');
    expect(goblinViewAfter!.available).toBe(true);
    expect(goblinViewAfter!.respawnTurnsRemaining).toBeNull();
  });

  it('verifies that monster template ids from query match actual enemies in engaged group', () => {
    // This test specifically validates that queryMobGroups monsterTemplateIds
    // match the actual enemies created in the monster group

    const parseResult = parseTiledMap(buildMapInputWithData(mapFixtureInput));
    expect(parseResult.ok).toBe(true);
    if (!parseResult.ok) {
      throw new Error('parseTiledMap failed');
    }

    const mapRules2: MapRules = parseResult.value;

    const combatMap = createCombatMapRules(
      'arena-01',
      [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      [{ x: 8, y: 8 }]
    );
    const registryResult = createMapRegistry([{ ...mapRules2, exits: [] }, combatMap]);
    expect(registryResult.ok).toBe(true);
    if (!registryResult.ok) {
      throw new Error('createMapRegistry failed');
    }
    const registry = registryResult.value;

    const playerResult = createCharacter('TestPlayer');
    expect(playerResult.ok).toBe(true);
    if (!playerResult.ok) {
      throw new Error('createCharacter failed');
    }
    const player2: Character = playerResult.value;

    const overworldStateResult = createOverworldState(mapRules2, player2, monsterTemplates);
    expect(overworldStateResult.ok).toBe(true);
    if (!overworldStateResult.ok) {
      throw new Error('createOverworldState failed');
    }
    const overworldState2: OverworldState = overworldStateResult.value;

    // Query mob groups
    const views = queryMobGroups(overworldState2, 'overworld-01');
    const goblinView = views.find((v) => v.groupId === 'goblin-camp');
    const orcView = views.find((v) => v.groupId === 'orc-patrol');

    // Get the actual monster groups from state
    const goblinGroup = overworldState2.monsterGroups.find(
      (g: { readonly id: string }) => g.id === 'goblin-camp'
    );
    const orcGroup = overworldState2.monsterGroups.find(
      (g: { readonly id: string }) => g.id === 'orc-patrol'
    );

    // Verify query monsterTemplateIds match actual enemy templateIds
    expect(goblinView!.monsterTemplateIds).toEqual(goblinGroup!.enemies.map((e) => e.templateId));
    expect(orcView!.monsterTemplateIds).toEqual(orcGroup!.enemies.map((e) => e.templateId));

    // Engage and verify the enemies in the engaged group match the template IDs
    const engageResult = engageMobGroup(
      overworldState2,
      'overworld-01',
      'goblin-camp',
      player2,
      registry
    );
    expect(engageResult.result.ok).toBe(true);

    // The engaged event should have spawnCandidates for the enemy count
    const engagedEvent = engageResult.events[0] as OverworldEvent & {
      type: 'MobGroupEngaged';
    };
    expect(engagedEvent.spawnCandidates.length).toBe(goblinGroup!.enemies.length);
  });

  it('handles error cases gracefully: unknown template, unavailable group, etc.', () => {
    const parseResult = parseTiledMap(buildMapInputWithData(mapFixtureInput));
    expect(parseResult.ok).toBe(true);
    if (!parseResult.ok) {
      throw new Error('parseTiledMap failed');
    }

    const mapRules3: MapRules = parseResult.value;

    const combatMap = createCombatMapRules('arena-01', [{ x: 1, y: 1 }], [{ x: 8, y: 8 }]);
    const registryResult = createMapRegistry([{ ...mapRules3, exits: [] }, combatMap]);
    expect(registryResult.ok).toBe(true);
    if (!registryResult.ok) {
      throw new Error('createMapRegistry failed');
    }
    const registry = registryResult.value;

    const playerResult = createCharacter('ErrorTest');
    expect(playerResult.ok).toBe(true);
    if (!playerResult.ok) {
      throw new Error('createCharacter failed');
    }
    const player: Character = playerResult.value;

    // Test: unknown monster template in anchor
    const badMapRules: MapRules = {
      ...mapRules3,
      mobGroupAnchors: [
        {
          cell: { x: 1, y: 1 },
          groupId: 'bad-group',
          monsterTemplateIds: ['nonexistent-template'],
          respawnTurns: 5,
          direction: 'S',
        },
      ],
    };
    const badStateResult = createOverworldState(badMapRules, player, monsterTemplates);
    expect(badStateResult.ok).toBe(false);
    if (badStateResult.ok) {
      throw new Error('Expected failure');
    }
    expect(badStateResult.error).toBe('unknown-monster-template');

    // Test: engage unavailable group
    const goodStateResult = createOverworldState(mapRules3, player, monsterTemplates);
    expect(goodStateResult.ok).toBe(true);
    if (!goodStateResult.ok) {
      throw new Error('Expected success');
    }
    let state: OverworldState = goodStateResult.value;

    // First engage
    const engage1 = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    expect(engage1.result.ok).toBe(true);
    state = engage1.state;

    // Second engage should fail with mob-group-unavailable
    const engage2 = engageMobGroup(state, 'overworld-01', 'goblin-camp', player, registry);
    expect(engage2.result.ok).toBe(false);
    if (engage2.result.ok) {
      throw new Error('Expected failure');
    }
    expect(engage2.result.error).toBe('mob-group-unavailable');

    // Test: engage not-found group
    const engage3 = engageMobGroup(state, 'overworld-01', 'nonexistent-group', player, registry);
    expect(engage3.result.ok).toBe(false);
    if (engage3.result.ok) {
      throw new Error('Expected failure');
    }
    expect(engage3.result.error).toBe('mob-group-not-found');

    // Test: engage with player defeated
    const defeatedPlayer: Character = { ...player, currentHp: 0 };
    const stateWithGoodGroup = {
      ...state,
      respawnTimers: { ...state.respawnTimers, 'goblin-camp': 0 },
    };
    const engage4 = engageMobGroup(
      stateWithGoodGroup,
      'overworld-01',
      'goblin-camp',
      defeatedPlayer,
      registry
    );
    expect(engage4.result.ok).toBe(false);
    if (engage4.result.ok) {
      throw new Error('Expected failure');
    }
    expect(engage4.result.error).toBe('player-defeated');
  });
});
