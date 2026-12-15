import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import type { CombatState } from '../src/combat';
import enemyAiFixture from '../../../fixtures/combat/enemy-ai.json';
import enemyAiEventsFixture from '../../../fixtures/combat/enemy-ai-events.json';

const damageInput = {
  map: { width: 3, height: 3, blocked: [] },
  player: { id: 'player', cell: { x: 0, y: 0 }, currentHp: 20, currentMp: 1, spells: [] },
  enemies: [
    { id: 'enemy-a', cell: { x: 1, y: 0 }, currentHp: 12, currentMp: 1, spells: ['spell-strike'] },
  ],
};

function startedEnemyTurnState(): CombatState {
  const startResult = Harness.runAction(null, { op: 'start' }, damageInput);
  if (!startResult.ok) {
    throw new Error(`startCombat failed: ${startResult.error}`);
  }
  const afterPrelude = Harness.applyPrelude(startResult.value, [{ op: 'endTurn' }]);
  if (afterPrelude.ok === false) {
    throw new Error(`prelude failed: ${afterPrelude.error}`);
  }
  return afterPrelude as CombatState;
}

describe('Enemy AI turn — runEnemyTurn (fixture cases)', () => {
  const fixtures = [enemyAiFixture, enemyAiEventsFixture];

  for (const fixture of fixtures) {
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
          const actionResult = Harness.runAction(state, c.action, c.input);
          projection = Harness.projectEnemyTurn(actionResult);
        }

        Harness.checkProjection(projection, c.expected);
      });
    }
  }

  it('the input state is not mutated', () => {
    const state = startedEnemyTurnState();
    const beforeProjection = Harness.projectState({ ok: true, value: state });

    const result = Harness.runAction(state, { op: 'enemyTurn' }, damageInput);
    expect(result.ok).toBe(true);

    expect(Harness.projectState({ ok: true, value: state })).toEqual(beforeProjection);
  });

  it('event order is stable for repeated calls on deeply equal states', () => {
    const first = Harness.runAction(startedEnemyTurnState(), { op: 'enemyTurn' }, damageInput);
    const second = Harness.runAction(startedEnemyTurnState(), { op: 'enemyTurn' }, damageInput);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(second.value.events).toEqual(first.value.events);
  });
});
