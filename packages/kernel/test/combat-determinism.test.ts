import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/turn-cycle-determinism.json';

describe('Turn-cycle determinism (fixture cases)', () => {
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // Start combat
      const startResult = Harness.runAction(null, { op: 'start' }, c.input);
      if (!startResult.ok) {
        const projection = Harness.projectState(startResult);
        Harness.checkProjection(projection, c.expected, startResult.value);
        return;
      }
      
      // Apply prelude
      let state = startResult.value;
      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }
      
      // Run the main action
      const actionResult = Harness.runAction(state, { op: c.action.op }, c.input);
      const projection = Harness.projectState(actionResult);
      
      // Check basic success
      expect(projection.ok).toBe(c.expected.ok);
      
      // Check determinism - for repeat=2, run the action twice starting from the same base state
      if (c.action.repeat === 2 && startResult.ok) {
        // First run: apply prelude to start state, then run action
        const stateForFirst = Harness.applyPrelude(startResult.value, c.prelude || []);
        const result1 = Harness.runAction(stateForFirst, { op: c.action.op }, c.input);
        const projection1 = Harness.projectState(result1);
        
        // Second run: apply prelude to start state again (same base), then run action
        const stateForSecond = Harness.applyPrelude(startResult.value, c.prelude || []);
        const result2 = Harness.runAction(stateForSecond, { op: c.action.op }, c.input);
        const projection2 = Harness.projectState(result2);
        
        // Check that results are identical
        expect(projection2).toEqual(projection1);
      }
      
      // Handle special expected fields
      if (c.expected.checkIntegers) {
        // Use the main projection (already computed above)
        expect(Number.isInteger(projection.round)).toBe(true);
        if (projection.combatants) {
          for (const combatant of projection.combatants) {
            expect(Number.isInteger(combatant.currentAp)).toBe(true);
            expect(Number.isInteger(combatant.currentMp)).toBe(true);
          }
        }
      }
      
      if (c.expected.inputPreserved) {
        // Verify immutability
        const originalRound = state.round;
        const originalAp = state.combatants[state.turnOrder[state.activeIndex]].currentAp;
        
        const againResult = Harness.runAction(state, { op: c.action.op }, c.input);
        if (!againResult.ok) throw new Error(`Again result failed: ${againResult.error}`);
        
        expect(state.round).toBe(originalRound);
        expect(state.combatants[state.turnOrder[state.activeIndex]].currentAp).toBe(originalAp);
        expect(againResult.value.combatants[state.turnOrder[state.activeIndex]].currentAp).toBe(6); // fresh after use
      }
    });
  }
});
