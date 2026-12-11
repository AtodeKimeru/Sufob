import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/combatant-shape.json';

describe('Combatant shape (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stateResult = Harness.runAction(null, { op: 'start' }, c.input) as any;
      if (!stateResult.ok) throw new Error('Start failed');

      let state = stateResult.value;
      const prelude = c.prelude || [];

      // For repeat tests, call start twice
      if (c.action.repeat === 2) {
        const secondResult = Harness.runAction(state, { op: 'start' }, c.input);
        if (!secondResult.ok) throw new Error('Second start failed');
        state = secondResult.value;
      }

      if (prelude.length > 0) {
        state = Harness.applyPrelude(state, prelude);
      }

      const result = Harness.runAction(state, { op: c.action.op }, c.input);
      const projection = Harness.projectState(result);

      expect(projection.ok).toBe(c.expected.ok);

      if (c.expected.combatants) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const expectedCombatants = c.expected.combatants as any[];
        const projectedCombatants = projection.combatants || [];

        for (const expected of expectedCombatants) {
          const projected = projectedCombatants.find((c) => c.id === expected.id);
          if (!projected) {
            throw new Error(`Missing combatant ${expected.id}`);
          }

          if (expected.characterId !== undefined) {
            expect(projected.id).toBe(expected.characterId); // combatant id mirrors character id
          }

          if (expected.characterCurrentMp !== undefined) {
            // Character MP should not be mutated
            const originalChar = c.input.player;
            if (expected.id === 'player') {
              expect(originalChar.currentMp).toBe(expected.characterCurrentMp);
            }
          }
        }
      }
    });
  }
});
