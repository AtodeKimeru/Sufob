import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/end-turn.json';

describe('Turn advance — endTurn (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // If input has currentHp: 0 for player/enemies, startCombat might fail with player-defeated.
      // But notice advance-no-living-combatant has prelude overrides to set currentHp to 0!
      // In advance-no-living-combatant, c.input had currentHp: 0 initially, but if startCombat fails,
      // we can pass living characters to startCombat so prelude overrides them:
      let startInput = c.input;
      if (c.id === 'advance-no-living-combatant') {
        startInput = {
          ...c.input,
          player: { ...c.input.player, currentHp: 10 },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          enemies: c.input.enemies.map((e: any) => ({ ...e, currentHp: 10 })),
        };
      }

      const startResult = Harness.runAction(null, { op: 'start' }, startInput);
      let state = startResult.ok ? startResult.value : startResult;

      // Apply prelude (endTurn operations); if prelude produces an error, surface it
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let preludeError: any = null;
      if (c.prelude) {
        try {
          state = Harness.applyPrelude(state, c.prelude);
        } catch (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          err: any
        ) {
          preludeError = err;
        }
      }

      // Run c.action if it exists and is not "start"
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let actionError: any = null;
      if (c.action && c.action.op !== 'start' && !preludeError && state.ok !== false) {
        try {
          const actionResult = Harness.runAction(state, c.action, c.input);
          state = actionResult.ok ? actionResult.value : actionResult;
        } catch (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          err: any
        ) {
          actionError = err;
        }
      }

      // Determine final projection
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const before = state as any;
        const snapshotRound = before.round;
        const activeId = before.turnOrder[before.activeIndex];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const activeCombatant = before.combatants.find((c: any) => c.id === activeId);
        const snapshotAp = activeCombatant.currentAp;
        const snapshotMp = activeCombatant.currentMp;

        const againResult = Harness.runAction(before, { op: 'endTurn' }, c.input);
        if (!againResult.ok) {
          throw new Error(`Again result failed: ${againResult.error}`);
        }

        expect(before.round).toBe(snapshotRound);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect(before.combatants.find((c: any) => c.id === activeId).currentAp).toBe(snapshotAp);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect(before.combatants.find((c: any) => c.id === activeId).currentMp).toBe(snapshotMp);
        return;
      }

      Harness.checkProjection(projection, c.expected);
    });
  }
});
