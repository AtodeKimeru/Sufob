import { createCharacter, startCombat } from '@sufob/kernel';
import type { Character, CharacterName, CombatState } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { createFightSetup } from '../src/game/fight-setup';
import { applyCommand } from '../src/game/game-loop';
import type { LoopInput } from '../src/game/game-loop';
import type { KernelCombatCommand } from '../src/input/commands';

function fightSetup() {
  const setup = createFightSetup();
  if (!setup.ok) {
    throw new Error(`fight setup failed: ${setup.error}`);
  }
  return setup.value;
}

function fightState(): CombatState {
  return fightSetup().state;
}

function combatantOf(state: CombatState, id: string) {
  const combatant = state.combatants.find((candidate) => candidate.id === id);
  if (combatant === undefined) {
    throw new Error(`missing combatant ${id}`);
  }
  return combatant;
}

function enemyIdOf(state: CombatState): string {
  const enemy = state.combatants.find((combatant) => combatant.id !== state.playerId);
  if (enemy === undefined) {
    throw new Error('fight setup must place one enemy');
  }
  return enemy.id;
}

function withHp(state: CombatState, id: string, currentHp: number): CombatState {
  return {
    ...state,
    combatants: state.combatants.map((combatant) =>
      combatant.id === id
        ? { ...combatant, character: { ...combatant.character, currentHp } }
        : combatant
    ),
  };
}

function character(id: string, spells: readonly string[]): Character {
  const created = createCharacter('Tester');
  if (!created.ok) {
    throw new Error(`character creation failed: ${created.error}`);
  }
  return { ...created.value, id, name: id as CharacterName, spells };
}

function run(state: CombatState, command: KernelCombatCommand, log: LoopInput['log'] = []) {
  return applyCommand({ state, log, command });
}

describe('createFightSetup', () => {
  it('starts a 6x6 combat fight with two distinct combatants and the player active', () => {
    const setup = fightSetup();

    expect(setup.mapRules.mapClass).toBe('combat');
    expect(setup.mapRules.width).toBe(6);
    expect(setup.mapRules.height).toBe(6);
    expect(setup.mapRules.mapId).toBe('arena-test-01');
    expect(setup.state.combatants).toHaveLength(2);
    expect(new Set(setup.state.combatants.map((combatant) => combatant.id)).size).toBe(2);
    expect(setup.state.combatants[0]?.id).toBe(setup.state.playerId);
    expect(setup.state.turnOrder[setup.state.activeIndex]).toBe(setup.state.playerId);
    expect(setup.state.round).toBe(1);
  });

  it('starts the player on BASE_AP and the enemy on 0 AP', () => {
    const state = fightState();

    expect(combatantOf(state, state.playerId).currentAp).toBe(6);
    expect(combatantOf(state, enemyIdOf(state)).currentAp).toBe(0);
  });

  it('is deterministic', () => {
    const first = fightSetup();
    const second = fightSetup();

    expect(first.state.combatants.map((combatant) => combatant.id)).toEqual(
      second.state.combatants.map((combatant) => combatant.id)
    );
    expect(first.state.combatants).toEqual(second.state.combatants);
    expect(first.state.turnOrder).toEqual(second.state.turnOrder);
  });
});

describe('applyCommand', () => {
  it('reduces the active AP and records a cast log line', () => {
    const state = fightState();
    const enemyId = enemyIdOf(state);

    const result = run(state, { kind: 'castSpell', spellId: 'spell-strike', targetId: enemyId });

    expect(result.error).toBeNull();
    expect(result.outcome).toBe('ongoing');
    expect(combatantOf(result.state, state.playerId).currentAp).toBe(3);
    expect(combatantOf(result.state, enemyId).character.currentHp).toBe(6);
    expect(result.log).toHaveLength(1);
    expect(result.log[0]?.kind).toBe('cast');
    expect(result.log[0]?.text).toContain('casts spell-strike');
    expect(result.log[0]?.text).toContain('Goblin HP 10 → 6');
    expect(result.log[0]?.text).toContain('Player AP 6 → 3');
  });

  it('runs the enemy turn automatically and hands control back', () => {
    const state = fightState();

    const result = run(state, { kind: 'endTurn' });

    expect(result.error).toBeNull();
    expect(result.outcome).toBe('ongoing');
    expect(result.state.turnOrder[result.state.activeIndex]).toBe(state.playerId);
    expect(combatantOf(result.state, state.playerId).character.currentHp).toBe(6);
    expect(result.state.round).toBe(2);

    expect(result.log.map((entry) => entry.kind)).toEqual(['turn', 'cast', 'turn']);
    expect(result.log[1]?.text).toContain('Goblin acts');
    expect(result.log[2]?.text).toContain('Round 2');
  });

  it('reports player-win when the last enemy is defeated', () => {
    const state = fightState();
    const enemyId = enemyIdOf(state);
    const nearlyDead = withHp(state, enemyId, 1);

    const result = run(nearlyDead, {
      kind: 'castSpell',
      spellId: 'spell-strike',
      targetId: enemyId,
    });

    expect(result.outcome).toBe('player-win');
    expect(combatantOf(result.state, enemyId).character.currentHp).toBe(0);
    expect(result.log.map((entry) => entry.kind)).toEqual(['cast', 'outcome']);
    expect(result.log[1]?.text).toBe('Victory');
  });

  it('reports player-loss when the player is defeated', () => {
    const state = fightState();
    const fragile = withHp(state, state.playerId, 1);

    const result = run(fragile, { kind: 'endTurn' });

    expect(result.outcome).toBe('player-loss');
    expect(combatantOf(result.state, state.playerId).character.currentHp).toBe(0);
    expect(result.log.at(-1)).toMatchObject({ kind: 'outcome', text: 'Defeat' });
  });

  it('surfaces a kernel rejection without changing the state', () => {
    const state = fightState();
    const enemyId = enemyIdOf(state);

    const result = run(state, { kind: 'castSpell', spellId: 'spell-mend', targetId: enemyId });

    expect(result.error).toBe('spell-not-known');
    expect(result.state).toBe(state);
    expect(result.outcome).toBe('ongoing');
    expect(result.log).toHaveLength(1);
    expect(result.log[0]?.kind).toBe('error');
    expect(result.log[0]?.text).toContain('spell-not-known');
  });

  it('does not mutate the input state or log', () => {
    const state = fightState();
    const before = structuredClone(state);
    const log = Object.freeze([{ seq: 1, kind: 'info' as const, text: 'Fight!' }]);

    run(state, { kind: 'endTurn' }, log);

    expect(state).toEqual(before);
    expect(log).toHaveLength(1);
  });

  it('is a no-op once the fight is decided', () => {
    const state = fightState();
    const decided = withHp(state, enemyIdOf(state), 0);

    const result = run(decided, { kind: 'endTurn' }, []);

    expect(result.state).toBe(decided);
    expect(result.outcome).toBe('player-win');
    expect(result.error).toBeNull();
    expect(result.log).toHaveLength(0);
  });

  it('lets every enemy act and returns control to the player within the bound', () => {
    const { mapRules } = fightSetup();
    const started = startCombat({
      mapRules,
      player: { character: character('player-1', ['spell-strike']), cell: { x: 1, y: 2 } },
      enemies: [
        { character: character('enemy-a', ['spell-strike']), cell: { x: 4, y: 3 } },
        { character: character('enemy-b', ['spell-strike']), cell: { x: 5, y: 5 } },
      ],
    });
    if (!started.ok) {
      throw new Error(`startCombat failed: ${started.error}`);
    }
    const state = started.value;

    const result = run(state, { kind: 'endTurn' });

    expect(result.state.turnOrder[result.state.activeIndex]).toBe(state.playerId);
    expect(result.state.round).toBe(2);
    expect(combatantOf(result.state, state.playerId).character.currentHp).toBe(2);
    expect(result.log.map((entry) => entry.kind)).toEqual(['turn', 'cast', 'turn', 'cast', 'turn']);
    expect(result.log[1]?.text).toContain('enemy-a acts');
    expect(result.log[3]?.text).toContain('enemy-b acts');
  });

  it('does not call endTurn a second time when the enemy ended its own turn', () => {
    const { mapRules } = fightSetup();
    const started = startCombat({
      mapRules,
      player: { character: character('player-1', ['spell-strike']), cell: { x: 1, y: 2 } },
      enemies: [{ character: character('enemy-a', []), cell: { x: 4, y: 3 } }],
    });
    if (!started.ok) {
      throw new Error(`startCombat failed: ${started.error}`);
    }

    // The enemy knows no spell, so `runEnemyTurn` ends its own turn. The round must
    // advance exactly once and control must return to the player untouched.
    const result = run(started.value, { kind: 'endTurn' });

    expect(result.state.turnOrder[result.state.activeIndex]).toBe(started.value.playerId);
    expect(result.state.round).toBe(2);
    expect(combatantOf(result.state, started.value.playerId).character.currentHp).toBe(10);
    expect(result.log.map((entry) => entry.kind)).toEqual(['turn', 'turn']);
  });
});
