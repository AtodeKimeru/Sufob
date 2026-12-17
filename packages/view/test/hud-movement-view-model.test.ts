import { createCharacter, startCombat } from '@sufob/kernel';
import type { Cell, Character, CombatState, MapRules } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { buildHudViewModel } from '../src/hud/view-model';

const EXPECTED_REACHABLE: readonly Cell[] = [
  { x: 2, y: 1 },
  { x: 2, y: 0 },
  { x: 1, y: 1 },
  { x: 3, y: 1 },
  { x: 1, y: 0 },
  { x: 3, y: 0 },
  { x: 0, y: 1 },
  { x: 4, y: 1 },
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 0, y: 2 },
  { x: 4, y: 2 },
];

function character(id: string, name: string): Character {
  const created = createCharacter(name);
  if (!created.ok) {
    throw new Error(`character creation failed: ${created.error}`);
  }
  return { ...created.value, id, name: name as Character['name'] };
}

/** 5x5 board: collision at (2,2), occupied cells at (1,2) and (3,2). */
function movementRules(): MapRules {
  const collision = new Uint8Array(5 * 5);
  collision[2 * 5 + 2] = 1;
  return {
    mapId: 'movement-fixture-01',
    mapClass: 'combat',
    width: 5,
    height: 5,
    collision,
    blocksLoS: new Uint8Array(5 * 5),
    exits: [],
    teamASpawns: [{ x: 2, y: 1 }],
    teamBSpawns: [
      { x: 1, y: 2 },
      { x: 3, y: 2 },
    ],
    mobGroupAnchors: [],
  };
}

function movementState(): CombatState {
  const started = startCombat({
    mapRules: movementRules(),
    player: { character: character('player-1', 'Player'), cell: { x: 2, y: 1 } },
    enemies: [
      { character: character('enemy-a', 'EnemyA'), cell: { x: 1, y: 2 } },
      { character: character('enemy-b', 'EnemyB'), cell: { x: 3, y: 2 } },
    ],
  });
  if (!started.ok) {
    throw new Error(`startCombat failed: ${started.error}`);
  }
  return started.value;
}

describe('buildHudViewModel movement fields', () => {
  it('exposes currentMp and maxMp and computes reachableCells from currentMp', () => {
    const state = movementState();

    const view = buildHudViewModel(state, null);

    expect(view.mp).toBe(3);
    expect(view.maxMp).toBe(3);
    expect(view.reachableCells).toEqual(EXPECTED_REACHABLE);
  });

  it('includes the active cell itself at cost 0 (kernel reachable semantics)', () => {
    const state = movementState();
    const playerId = state.playerId;

    const view = buildHudViewModel(state, null);

    expect(view.activeId).toBe(playerId);
    expect(view.reachableCells[0]).toEqual({ x: 2, y: 1 });
  });

  it('excludes blocked and occupied cells from reachableCells', () => {
    const view = buildHudViewModel(movementState(), null);
    const keys = new Set(view.reachableCells.map((cell) => `${cell.x},${cell.y}`));

    expect(keys.has('2,2')).toBe(false);
    expect(keys.has('1,2')).toBe(false);
    expect(keys.has('3,2')).toBe(false);
  });

  it('uses the active combatant currentMp as the reachable budget', () => {
    const state = movementState();
    const spent: CombatState = {
      ...state,
      combatants: state.combatants.map((combatant) =>
        combatant.id === state.playerId ? { ...combatant, currentMp: 1 } : combatant
      ),
    };

    const view = buildHudViewModel(spent, null);

    expect(view.mp).toBe(1);
    expect(view.reachableCells).toEqual([
      { x: 2, y: 1 },
      { x: 2, y: 0 },
      { x: 1, y: 1 },
      { x: 3, y: 1 },
    ]);
  });

  it('computes the optimal preview path and MP cost for a reachable target', () => {
    const view = buildHudViewModel(movementState(), null, { x: 4, y: 2 });

    expect(view.previewPath).toEqual([
      { x: 3, y: 1 },
      { x: 4, y: 1 },
      { x: 4, y: 2 },
    ]);
    expect(view.previewMpCost).toBe(3);
    expect(view.previewMpCost).toBe(view.previewPath.length);
  });

  it('returns an empty preview path and zero cost without a preview target', () => {
    const view = buildHudViewModel(movementState(), null);

    expect(view.previewPath).toEqual([]);
    expect(view.previewMpCost).toBe(0);
  });

  it('returns an empty preview path and zero cost for a blocked target', () => {
    const view = buildHudViewModel(movementState(), null, { x: 2, y: 2 });

    expect(view.previewPath).toEqual([]);
    expect(view.previewMpCost).toBe(0);
  });

  it('returns an empty preview path and zero cost for the active cell itself', () => {
    const view = buildHudViewModel(movementState(), null, { x: 2, y: 1 });

    expect(view.previewPath).toEqual([]);
    expect(view.previewMpCost).toBe(0);
  });

  it('returns an empty preview path and zero cost for a target beyond currentMp', () => {
    // (4,4) is Manhattan distance 5 from (2,1), beyond currentMp 3.
    const view = buildHudViewModel(movementState(), null, { x: 4, y: 4 });

    expect(view.previewPath).toEqual([]);
    expect(view.previewMpCost).toBe(0);
  });

  it('treats a defeated combatant as blocking occupancy for reachable cells and preview paths', () => {
    const state = movementState();
    const defeated: CombatState = {
      ...state,
      combatants: state.combatants.map((combatant) =>
        combatant.id === 'enemy-a'
          ? {
              ...combatant,
              character: { ...combatant.character, currentHp: 0 },
            }
          : combatant
      ),
    };

    // Target (0,2): if (1,2) were passable the shortest path would use it
    // ((1,2),(0,2)); with the defeated occupant blocking, the path detours.
    const view = buildHudViewModel(defeated, null, { x: 0, y: 2 });

    const reachableKeys = new Set(view.reachableCells.map((cell) => `${cell.x},${cell.y}`));
    expect(reachableKeys.has('1,2')).toBe(false);
    expect(view.previewPath).toEqual([
      { x: 1, y: 1 },
      { x: 0, y: 1 },
      { x: 0, y: 2 },
    ]);
    expect(view.previewMpCost).toBe(3);
    expect(view.previewPath).not.toContainEqual({ x: 1, y: 2 });
  });

  it('does not mutate the input state and returns deeply equal models', () => {
    const state = movementState();
    const before = structuredClone(state);
    const target = { x: 4, y: 2 };

    const first = buildHudViewModel(state, null, target);
    const second = buildHudViewModel(state, null, target);

    expect(first).toEqual(second);
    expect(state).toEqual(before);
  });
});
