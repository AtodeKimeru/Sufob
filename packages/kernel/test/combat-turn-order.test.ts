import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import fixture from '../../../fixtures/combat/turn-order.json';

describe('Deterministic turn order (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      const result = Harness.runAction(null, { op: 'start' }, c.input);
      const projection = Harness.projectState(result);

      expect(projection.ok).toBe(true);
      expect(projection.turnOrder).toEqual(c.expected.result.turnOrder);
      expect(projection.combatants).toBeDefined();

      // Verify combatantOrder is same as turnOrder
      const projectedIds = projection.combatants!.map((c) => c.id);
      expect(projectedIds.sort()).toEqual(c.expected.result.combatantOrder.sort());
    });
  }
});
