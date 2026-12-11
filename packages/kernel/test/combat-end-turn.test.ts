import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/end-turn.json';

describe('Turn advance — endTurn (fixture cases)', () => {
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // Special case: advance-no-living-combatant has both player and enemy defeated
      // at input time. startCombat will reject this, so we hand-build a valid state
      // and then run endTurn.
      let state: any;

      if (c.id === 'advance-no-living-combatant') {
        // Hand-build a combat state where both are defeated by using startCombat
        // with valid input, then override both to 0 HP.
        const validInput = {
          map: c.input.map,
          player: { ...c.input.player, currentHp: 10 }, // Start with valid HP
          enemies: c.input.enemies.map((e: any) => ({ ...e, currentHp: 10 })), // Start valid
        };
        const startResult = Harness.runAction(null, { op: 'start' }, validInput);
        state = startResult.ok ? startResult.value : startResult;

        // Now override both to defeated state (0 HP for all)
        if (state.ok !== false && state.combatants) {
          state = {
            ...state,
            combatants: state.combatants.map((c: any) => ({
              ...c,
              character: { ...c.character, currentHp: 0 },
            })),
          };
        }
      } else {
        // Normal case: startCombat with the fixture input
        const startResult = Harness.runAction(null, { op: 'start' }, c.input);
        state = startResult.ok ? startResult.value : startResult;
      }

      // Apply prelude (endTurn operations); if prelude produces an error, surface it
      let preludeError: any = null;
      if (c.prelude) {
        try {
          state = Harness.applyPrelude(state, c.prelude);
        } catch (err: any) {
          preludeError = err;
        }
      }

      // Run c.action if it exists and is not "start"
      let actionError: any = null;
      if (
        c.action &&
        c.action.op !== 'start' &&
        !preludeError &&
        state.ok !== false
      ) {
        try {
          const actionResult = Harness.runAction(state, c.action, c.input);
          state = actionResult.ok ? actionResult.value : actionResult;
        } catch (err: any) {
          actionError = err;
        }
      }

      // Determine final projection
      let projection: any;
      if (actionError) {
        projection = { ok: false, error: actionError.message };
      } else if (preludeError) {
        projection = { ok: false, error: preludeError.message };
      } else if (state.ok === false) {
        // State itself is an error result (e.g. endTurn prelude failing silently)
        projection = { ok: false, error: state.error };
      } else {
        projection = Harness.projectState({ ok: true, value: state });
      }

      // inputPreserved sentinel: verify immutability of the state before endTurn call
      if (c.expected.inputPreserved !== undefined) {
        const before = state as any;
        const snapshotRound = before.round;
        const activeId = before.turnOrder[before.activeIndex];
        const activeCombatant = before.combatants.find((c: any) => c.id === activeId);
        const snapshotAp = activeCombatant.currentAp;
        const snapshotMp = activeCombatant.currentMp;

        const againResult = Harness.runAction(before, { op: 'endTurn' }, c.input);
        if (!againResult.ok) {
          throw new Error(`Again result failed: ${againResult.error}`);
        }

        expect(before.round).toBe(snapshotRound);
        expect(
          before.combatants.find((c: any) => c.id === activeId).currentAp
        ).toBe(snapshotAp);
        expect(
          before.combatants.find((c: any) => c.id === activeId).currentMp
        ).toBe(snapshotMp);
        return;
      }

      Harness.checkProjection(projection, c.expected);
    });
  }
});
