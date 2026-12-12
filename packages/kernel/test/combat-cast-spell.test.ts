import { describe, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/cast-spell.json';

describe('Spell casting — castSpell (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // Start combat
      const startResult = Harness.runAction(null, { op: 'start' }, c.input);
      if (!startResult.ok) {
        // For error cases, check the projection directly
        const projection = Harness.projectState(startResult);
        Harness.checkProjection(projection, c.expected);
        return;
      }

      // Apply prelude; if prelude produces an error, surface it
      let state = startResult.value;
      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }

      // Determine final projection
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let projection: any;
      if (state.ok === false) {
        // State is an error result (prelude operation failed)
        projection = { ok: false, error: state.error };
      } else {
        projection = Harness.projectState({ ok: true, value: state });
      }

      Harness.checkProjection(projection, c.expected);
    });
  }
});
