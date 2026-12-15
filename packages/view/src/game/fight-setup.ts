/**
 * Initial fight setup without a Tiled file (design-view D8).
 *
 * Everything is built in memory: a 6x6 `MapRules`, two `Character` values and the
 * `startCombat` call. Deterministic, pure, no I/O, no randomness. The view is not
 * inventing a rule here, it is supplying content.
 */

import { createCharacter, startCombat } from '@sufob/kernel';
import type { Character, CharacterName, CombatState, MapRules } from '@sufob/kernel';

const ARENA_WIDTH = 6;
const ARENA_HEIGHT = 6;
const PLAYER_ID = 'player-1';
const ENEMY_ID = 'enemy-1';

const PLAYER_CELL = { x: 1, y: 2 } as const;
const ENEMY_CELL = { x: 4, y: 3 } as const;

export type FightSetup = {
  readonly mapRules: MapRules;
  readonly state: CombatState;
};

export type FightSetupResult =
  | { readonly ok: true; readonly value: FightSetup }
  | { readonly ok: false; readonly error: string };

/**
 * 6x6 combat map with two pillar cells so the wall tile colour is visible.
 * `blocksLoS` and `exits` are unused in this slice but part of `MapRules`.
 */
function arenaMapRules(): MapRules {
  const cellCount = ARENA_WIDTH * ARENA_HEIGHT;
  const collision = new Uint8Array(cellCount);
  collision[2 * ARENA_WIDTH + 2] = 1;
  collision[4 * ARENA_WIDTH + 3] = 1;

  return {
    mapId: 'arena-test-01',
    mapClass: 'combat',
    width: ARENA_WIDTH,
    height: ARENA_HEIGHT,
    collision,
    blocksLoS: new Uint8Array(cellCount),
    exits: [],
    teamASpawns: [{ x: PLAYER_CELL.x, y: PLAYER_CELL.y }],
    teamBSpawns: [{ x: ENEMY_CELL.x, y: ENEMY_CELL.y }],
    mobGroupAnchors: [],
  };
}

export function createFightSetup(): FightSetupResult {
  const playerBase = createCharacter('Player');
  if (!playerBase.ok) {
    return { ok: false, error: playerBase.error };
  }
  const enemyBase = createCharacter('Goblin');
  if (!enemyBase.ok) {
    return { ok: false, error: enemyBase.error };
  }

  const player: Character = {
    ...playerBase.value,
    id: PLAYER_ID,
    name: 'Player' as CharacterName,
    maxHp: 10,
    currentHp: 10,
    maxMp: 3,
    currentMp: 3,
    spells: ['spell-strike', 'spell-shove'],
  };

  const enemy: Character = {
    ...enemyBase.value,
    id: ENEMY_ID,
    name: 'Goblin' as CharacterName,
    maxHp: 10,
    currentHp: 10,
    maxMp: 3,
    currentMp: 3,
    spells: ['spell-strike'],
  };

  const mapRules = arenaMapRules();

  const started = startCombat({
    mapRules,
    player: { character: player, cell: { x: PLAYER_CELL.x, y: PLAYER_CELL.y } },
    enemies: [{ character: enemy, cell: { x: ENEMY_CELL.x, y: ENEMY_CELL.y } }],
  });

  if (!started.ok) {
    return { ok: false, error: started.error };
  }

  return { ok: true, value: { mapRules, state: started.value } };
}
