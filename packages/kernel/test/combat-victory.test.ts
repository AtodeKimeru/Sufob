import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import type { CombatState } from '../src/combat';
import fixture from '../../../fixtures/combat/victory.json';

describe('Combat outcome — evaluateCombat (fixture cases)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const c of (fixture as any).cases) {
    it(c.id, () => {
      const startResult = Harness.runAction(null, { op: 'start' }, c.input);
      let state = startResult.ok ? startResult.value : startResult;

      if (c.prelude) {
        state = Harness.applyPrelude(state, c.prelude);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let projection: any;
      if (state.ok === false) {
        // A prelude operation failed before the action could run.
        projection = { ok: false, error: state.error };
      } else {
        projection = Harness.runAction(state, c.action, c.input);
      }

      Harness.checkProjection(projection, c.expected);
    });
  }

  it('evaluation is pure and deterministic', () => {
    const input = {
      map: { width: 3, height: 3, blocked: [] },
      player: { id: 'player', cell: { x: 0, y: 0 }, currentHp: 10, currentMp: 1 },
      enemies: [{ id: 'enemy-a', cell: { x: 1, y: 0 }, currentHp: 8, currentMp: 1 }],
    };

    const startResult = Harness.runAction(null, { op: 'start' }, input);
    if (!startResult.ok) {
      throw new Error(`startCombat failed: ${startResult.error}`);
    }
    const state = startResult.value as CombatState;
    const beforeProjection = Harness.projectState({ ok: true, value: state });

    const first = Harness.runAction(state, { op: 'evaluate' }, input);
    const second = Harness.runAction(state, { op: 'evaluate' }, input);

    expect(first).toEqual(second);
    expect(Harness.projectState({ ok: true, value: state })).toEqual(beforeProjection);
  });
});
