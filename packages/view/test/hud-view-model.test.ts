import type { CombatState } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { createFightSetup } from '../src/game/fight-setup';
import { buildHudViewModel } from '../src/hud/view-model';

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

/** Player on 3 AP, knowing a 3-AP spell and a 4-AP spell. */
function threeApState(): CombatState {
  const base = fightState();
  const player = combatantOf(base, base.playerId);
  return {
    ...base,
    combatants: base.combatants.map((combatant) =>
      combatant.id === player.id
        ? {
            ...combatant,
            currentAp: 3,
            character: { ...combatant.character, spells: ['spell-strike', 'spell-mend'] },
          }
        : combatant
    ),
  };
}

describe('buildHudViewModel', () => {
  it('projects the active combatant fields', () => {
    const state = threeApState();
    const player = combatantOf(state, state.playerId);

    const view = buildHudViewModel(state, null);

    expect(view.valid).toBe(true);
    expect(view.activeId).toBe(player.id);
    expect(view.activeName).toBe(player.character.name);
    expect(view.ap).toBe(3);
    expect(view.mp).toBe(player.currentMp);
    expect(view.hp).toBe(player.character.currentHp);
    expect(view.maxHp).toBe(player.character.maxHp);
    expect(view.round).toBe(state.round);
    expect(view.isPlayerTurn).toBe(true);
    expect(view.canIssueCommands).toBe(true);
    expect(view.outcome).toBe('ongoing');
  });

  it('marks a spell castable only when its AP cost fits the active AP', () => {
    const view = buildHudViewModel(threeApState(), null);

    const strike = view.spells.find((spell) => spell.id === 'spell-strike');
    const mend = view.spells.find((spell) => spell.id === 'spell-mend');

    expect(strike).toMatchObject({ apCost: 3, castable: true });
    expect(mend).toMatchObject({ apCost: 4, castable: false });
  });

  it('does not mutate the input state and returns deeply equal models', () => {
    const state = threeApState();
    const before = structuredClone(state);

    const first = buildHudViewModel(state, null);
    const second = buildHudViewModel(state, null);

    expect(first).toEqual(second);
    expect(state).toEqual(before);
  });

  it('lists every combatant with its coarse rows', () => {
    const state = threeApState();
    const view = buildHudViewModel(state, null);

    expect(view.combatants).toHaveLength(state.combatants.length);
    expect(view.combatants.map((combatant) => combatant.id)).toEqual(
      state.combatants.map((combatant) => combatant.id)
    );
    expect(view.combatants[0]).toMatchObject({ isPlayer: true, isActive: true, defeated: false });
  });

  it('forbids commands when the enemy is active', () => {
    const state = threeApState();
    const onEnemyTurn: CombatState = { ...state, activeIndex: 1 };

    const view = buildHudViewModel(onEnemyTurn, null);

    expect(view.activeId).not.toBe(onEnemyTurn.playerId);
    expect(view.isPlayerTurn).toBe(false);
    expect(view.canIssueCommands).toBe(false);
  });

  it('forbids commands once the fight is decided', () => {
    const state = threeApState();
    const playerId = state.playerId;
    const lost: CombatState = {
      ...state,
      combatants: state.combatants.map((combatant) =>
        combatant.id === playerId
          ? { ...combatant, character: { ...combatant.character, currentHp: 0 } }
          : combatant
      ),
    };

    const view = buildHudViewModel(lost, null);

    expect(view.outcome).toBe('player-loss');
    expect(view.canIssueCommands).toBe(false);
  });

  it('returns an invalid model for a malformed state instead of throwing', () => {
    const state = threeApState();
    const malformed: CombatState = { ...state, activeIndex: 99 };

    const view = buildHudViewModel(malformed, null);

    expect(view.valid).toBe(false);
    expect(view.activeId).toBe('');
    expect(view.ap).toBe(0);
    expect(view.spells).toEqual([]);
    expect(view.canIssueCommands).toBe(false);
    expect(view.combatants).toHaveLength(malformed.combatants.length);
  });

  it('gives each known spell a non-empty icon placeholder', () => {
    const view = buildHudViewModel(threeApState(), null);

    expect(view.spells).toHaveLength(2);
    for (const spell of view.spells) {
      expect(spell.icon).toBeTypeOf('string');
      expect(spell.icon.length).toBeGreaterThan(0);
    }
    // Verify specific mappings for the spells in threeApState
    const strike = view.spells.find((spell) => spell.id === 'spell-strike');
    const mend = view.spells.find((spell) => spell.id === 'spell-mend');
    expect(strike?.icon).toBe('🟥');
    expect(mend?.icon).toBe('🟩');
  });
});
