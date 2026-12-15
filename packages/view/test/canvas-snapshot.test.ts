import { combatantsOnBoard } from '@sufob/kernel';
import type { CombatState } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { buildCanvasSnapshot, tileCells } from '../src/canvas/snapshot';
import { createFightSetup } from '../src/game/fight-setup';

function fightState(): CombatState {
  const setup = createFightSetup();
  if (!setup.ok) {
    throw new Error(`fight setup failed: ${setup.error}`);
  }
  return setup.value.state;
}

describe('tileCells', () => {
  it('returns width * height cells in row-major order', () => {
    const cells = tileCells({ width: 5, height: 5 });

    expect(cells).toHaveLength(25);
    expect(cells[0]).toEqual({ x: 0, y: 0 });
    expect(cells[1]).toEqual({ x: 1, y: 0 });
    expect(cells[5]).toEqual({ x: 0, y: 1 });
    expect(cells[24]).toEqual({ x: 4, y: 4 });
  });

  it('uses index = y * width + x for every cell', () => {
    const width = 6;
    const cells = tileCells({ width, height: 4 });

    cells.forEach((cell, index) => {
      expect(cell.y * width + cell.x).toBe(index);
    });
  });
});

describe('buildCanvasSnapshot', () => {
  it('reads map identity and bounds from the board', () => {
    const state = fightState();
    const snapshot = buildCanvasSnapshot(state);

    expect(snapshot.mapId).toBe('arena-test-01');
    expect(snapshot.mapId).toBe(state.board.mapId);
    expect(snapshot.width).toBe(state.board.bounds.width);
    expect(snapshot.height).toBe(state.board.bounds.height);
    expect(snapshot.width).toBe(6);
    expect(snapshot.height).toBe(6);
  });

  it('projects the same cells as combatantsOnBoard', () => {
    const state = fightState();
    const snapshot = buildCanvasSnapshot(state);
    const expected = new Map(
      combatantsOnBoard(state.board).map((onBoard) => [onBoard.id, onBoard.cell])
    );

    expect(snapshot.combatants).toHaveLength(expected.size);
    for (const combatant of snapshot.combatants) {
      expect(combatant.cell).toEqual(expected.get(combatant.id));
    }
  });

  it('follows state.combatants order, not board order', () => {
    const state = fightState();
    const snapshot = buildCanvasSnapshot(state);

    expect(snapshot.combatants.map((combatant) => combatant.id)).toEqual(
      state.combatants.map((combatant) => combatant.id)
    );
  });

  it('flags the player and the active combatant', () => {
    const state = fightState();
    const snapshot = buildCanvasSnapshot(state);

    const player = snapshot.combatants.find((combatant) => combatant.id === state.playerId);
    const enemy = snapshot.combatants.find((combatant) => combatant.id !== state.playerId);

    expect(player?.isPlayer).toBe(true);
    expect(player?.isActive).toBe(true);
    expect(enemy?.isPlayer).toBe(false);
    expect(enemy?.isActive).toBe(false);
    expect(snapshot.combatants.every((combatant) => combatant.defeated === false)).toBe(true);
  });

  it('reports hp/ap/mp and the defeated flag from the state', () => {
    const state = fightState();
    const enemyId = state.combatants[1]?.id;
    if (enemyId === undefined) {
      throw new Error('fight setup must place one enemy');
    }

    const defeatedState: CombatState = {
      ...state,
      combatants: state.combatants.map((combatant) =>
        combatant.id === enemyId
          ? { ...combatant, character: { ...combatant.character, currentHp: 0 } }
          : combatant
      ),
    };

    const snapshot = buildCanvasSnapshot(defeatedState);
    const player = snapshot.combatants.find((combatant) => combatant.id === state.playerId);
    const enemy = snapshot.combatants.find((combatant) => combatant.id === enemyId);

    expect(player).toMatchObject({ hp: 10, maxHp: 10, ap: 6, mp: 3 });
    expect(enemy).toMatchObject({ hp: 0, defeated: true });
  });

  it('skips a combatant that has no cell on the board', () => {
    const state = fightState();
    const ghost = state.combatants[1];
    if (ghost === undefined) {
      throw new Error('fight setup must place one enemy');
    }

    const withGhost: CombatState = {
      ...state,
      combatants: [...state.combatants, { ...ghost, id: 'ghost-1' }],
    };

    const snapshot = buildCanvasSnapshot(withGhost);

    expect(snapshot.combatants.map((combatant) => combatant.id)).toEqual(
      state.combatants.map((combatant) => combatant.id)
    );
  });
});
