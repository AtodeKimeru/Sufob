import { describe, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/start-combat.json';

describe('Combat initialization — startCombat (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // Start combat
      const startResult = Harness.runAction(null, { op: 'start' }, c.input);
      if (!startResult.ok) {
        // For error cases, check the projection directly
        const projection = Harness.projectState(startResult);
        Harness.checkProjection(projection, c.expected, startResult.value);
        return;
      }

      // Apply prelude
      let state = startResult.value;
      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }

      // Check the final state (no additional action)
      const projection = Harness.projectState({ ok: true, value: state });
      Harness.checkProjection(projection, c.expected, state);
    });
  }
});
