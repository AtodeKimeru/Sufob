import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/get-active-combatant.json';

describe('Active combatant — getActiveCombatant (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      let stateResult = Harness.runAction(null, { op: 'start' }, c.input);
      if (!stateResult.ok) throw new Error('Start failed');
      let state = stateResult.value;
      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }
      const result = Harness.runAction(state, { op: 'getActive' }, c.input);
      const projection = Harness.projectState(result);
      Harness.checkProjection(projection, c.expected);
    });
  }
});
