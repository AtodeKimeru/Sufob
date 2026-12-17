import { combatantsOnBoard } from '@sufob/kernel';
import type { Cell, CombatState } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { createFightSetup } from '../src/game/fight-setup';
import { applyCommand } from '../src/game/game-loop';
import type { LogEntry } from '../src/game/log';
import type { KernelCombatCommand } from '../src/input/commands';

function fightState(): CombatState {
  const setup = createFightSetup();
  if (!setup.ok) {
    throw new Error(`fight setup failed: ${setup.error}`);
  }
  return setup.value.state;
}

function combatantOf(state: CombatState, id: string) {
  const combatant = state.combatants.find((candidate) => candidate.id === id);
  if (combatant === undefined) {
    throw new Error(`missing combatant ${id}`);
  }
  return combatant;
}

function cellOf(state: CombatState, id: string): Cell {
  const onBoard = combatantsOnBoard(state.board).find((candidate) => candidate.id === id);
  if (onBoard === undefined) {
    throw new Error(`missing board occupant ${id}`);
  }
  return onBoard.cell;
}

function run(state: CombatState, command: KernelCombatCommand, log: readonly LogEntry[] = []) {
  return applyCommand({ state, log, command });
}

describe('applyCommand move', () => {
  it('applies a move through spendMpToMoveInCombat, spending MP and recording a move log entry', () => {
    const state = fightState();
    const before = structuredClone(state);
    const path: readonly Cell[] = [
      { x: 1, y: 1 },
      { x: 1, y: 0 },
    ];

    const result = run(state, { kind: 'move', path });

    expect(result.error).toBeNull();
    expect(result.outcome).toBe('ongoing');
    expect(result.state.turnOrder[result.state.activeIndex]).toBe(state.playerId);
    expect(combatantOf(result.state, state.playerId).currentMp).toBe(1);
    expect(combatantOf(result.state, state.playerId).character.currentMp).toBe(3);
    expect(cellOf(result.state, state.playerId)).toEqual({ x: 1, y: 0 });
    expect(result.log).toHaveLength(1);
    expect(result.log[0]).toMatchObject({ kind: 'move' });
    expect(result.log[0]?.text).toContain('Player moves');
    expect(result.log[0]?.text).toContain('MP 3 → 1');
    expect(result.log[0]?.text).toContain('path (1,1)→(1,0)');
    expect(result.log[0]?.text).toContain('cost 2 MP');
    expect(state).toEqual(before);
  });

  it('rejects a blocked move path and leaves the state unchanged', () => {
    const state = fightState();

    const result = run(state, { kind: 'move', path: [{ x: 2, y: 2 }] });

    expect(result.error).toBe('invalid-path');
    expect(result.state).toBe(state);
    expect(result.outcome).toBe('ongoing');
    expect(result.log).toHaveLength(1);
    expect(result.log[0]?.kind).toBe('error');
  });

  it('rejects a move path longer than the active currentMp', () => {
    const state = fightState();
    const path: readonly Cell[] = [
      { x: 1, y: 1 },
      { x: 1, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 },
    ];

    const result = run(state, { kind: 'move', path });

    expect(result.error).toBe('insufficient-mp');
    expect(result.state).toBe(state);
    expect(result.outcome).toBe('ongoing');
    expect(result.log).toHaveLength(1);
    expect(result.log[0]?.kind).toBe('error');
  });

  // Spec scenario "Move command is only accepted on the player's turn":
  // WHEN the active combatant is an enemy and a move command is received
  // THEN the loop rejects the command with not-active-combatant-turn and the state is unchanged.
  it('rejects a move command while an enemy is active', () => {
    const state = fightState();
    const enemyTurn: CombatState = { ...state, activeIndex: 1 };
    const enemyId = enemyTurn.turnOrder[enemyTurn.activeIndex];
    if (enemyId === undefined) {
      throw new Error('missing active enemy id');
    }
    const enemyMpBefore = combatantOf(enemyTurn, enemyId).currentMp;
    const enemyCellBefore = cellOf(enemyTurn, enemyId);
    const path: readonly Cell[] = [
      { x: 4, y: 2 },
      { x: 4, y: 1 },
    ];

    const result = run(enemyTurn, { kind: 'move', path });

    expect(result.error).toBe('not-active-combatant-turn');
    expect(result.state).toBe(enemyTurn);
    expect(combatantOf(result.state, enemyId).currentMp).toBe(enemyMpBefore);
    expect(cellOf(result.state, enemyId)).toEqual(enemyCellBefore);
  });
});
