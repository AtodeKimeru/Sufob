import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import type { CombatState, Combatant } from '../src/combat';
import fixture from '../../../fixtures/combat/end-combat.json';

describe('Combat termination — endCombat (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      const startResult = Harness.runAction(null, { op: 'start' }, c.input);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let state: any = startResult.ok ? startResult.value : startResult;

      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let projection: any;
      if (state.ok === false) {
        projection = { ok: false, error: state.error };
      } else {
        projection = Harness.runAction(state, c.action, c.input);
      }

      if (!projection.ok) {
        expect(projection.error).toBe(c.expected.error);
        return;
      }

      expect(projection.ok).toBe(true);

      const value = projection.value;

      expect(value.outcome).toBe(c.expected.outcome);

      if (c.expected.playerCharacter) {
        expect(value.playerCharacter.id).toBe(c.expected.playerCharacter.id);
        expect(value.playerCharacter.currentMp).toBe(c.expected.playerCharacter.characterCurrentMp);
        if (c.expected.playerCharacter.experience !== undefined) {
          expect(value.playerCharacter.experience).toBe(c.expected.playerCharacter.experience);
        }
      }

      if (c.expected.combatants) {
        expect(value.combatants).toHaveLength(c.expected.combatants.length);
        for (let i = 0; i < c.expected.combatants.length; i++) {
          const exp = c.expected.combatants[i];
          const got = value.combatants[i];
          expect(got.id).toBe(exp.id);
          expect(got.currentMp).toBe(exp.currentMp);
          expect(got.character.currentMp).toBe(exp.characterCurrentMp);
        }
      }

      if (c.expected.event) {
        expect(value.event).toMatchObject(c.expected.event);
      }

      // Immutability checks: input state must not be mutated
      if (c.immutable || c.fresh) {
        const stateObj = state as CombatState;
        const playerCombatant = stateObj.combatants.find(
          (cbt: Combatant) => cbt.id === c.input.player.id
        );
        expect(playerCombatant?.currentMp).toBe(c.input.player.currentMp);
        expect(playerCombatant?.character.currentMp).toBe(c.input.player.currentMp);
      }

      // Freshness checks: result must not share references with input
      if (c.fresh) {
        const stateObj = state as CombatState;
        expect(value.combatants).not.toBe(stateObj.combatants);
        const playerResultCombatant = value.combatants.find(
          (cb: Combatant) => cb.id === c.input.player.id
        );
        const playerInputCombatant = stateObj.combatants.find(
          (cb: Combatant) => cb.id === c.input.player.id
        );
        expect(playerResultCombatant).not.toBe(playerInputCombatant);
        expect(value.playerCharacter).not.toBe(playerInputCombatant?.character);
      }
    });
  }
});
