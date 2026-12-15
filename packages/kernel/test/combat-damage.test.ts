import { describe, expect, it } from 'vitest';
import * as Harness from './combat-harness';
import type { CombatState } from '../src/combat';
import fixture from '../../../fixtures/combat/damage.json';

describe('Damage on spell cast — castSpell targeting (fixture cases)', () => {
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
        projection = Harness.projectState(actionResult);
      }

      Harness.checkProjection(projection, c.expected);
    });
  }

  it('targeted cast is pure and returns a new combatants array', () => {
    const input = {
      map: { width: 3, height: 3, blocked: [] },
      player: {
        id: 'player',
        cell: { x: 0, y: 0 },
        currentHp: 10,
        currentMp: 1,
        spells: ['spell-strike'],
      },
      enemies: [
        { id: 'enemy-a', cell: { x: 1, y: 0 }, currentHp: 8, currentMp: 1, spells: [] },
        { id: 'enemy-b', cell: { x: 2, y: 0 }, currentHp: 6, currentMp: 1, spells: [] },
      ],
    };

    const startResult = Harness.runAction(null, { op: 'start' }, input);
    if (!startResult.ok) {
      throw new Error(`startCombat failed: ${startResult.error}`);
    }
    const before = startResult.value as CombatState;
    const beforeProjection = Harness.projectState({ ok: true, value: before });

    const result = Harness.runCastSpell(before, 'spell-strike', 'enemy-a');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // New combatants array, never the input reference.
    expect(result.value.combatants).not.toBe(before.combatants);

    // Only the active combatant and the target are new objects.
    const beforeActive = before.combatants.find((c) => c.id === 'player');
    const afterActive = result.value.combatants.find((c) => c.id === 'player');
    expect(afterActive).not.toBe(beforeActive);

    const beforeTarget = before.combatants.find((c) => c.id === 'enemy-a');
    const afterTarget = result.value.combatants.find((c) => c.id === 'enemy-a');
    expect(afterTarget).not.toBe(beforeTarget);

    const beforeBystander = before.combatants.find((c) => c.id === 'enemy-b');
    const afterBystander = result.value.combatants.find((c) => c.id === 'enemy-b');
    expect(afterBystander).toBe(beforeBystander);

    // Every projected input field is unchanged (input state was not mutated).
    expect(Harness.projectState({ ok: true, value: before })).toEqual(beforeProjection);
  });

  it('no-target cast is behaviorally byte-for-byte compatible (AP deducted, no HP changes, values preserved)', () => {
    const input = {
      map: { width: 3, height: 3, blocked: [] },
      player: {
        id: 'player',
        cell: { x: 0, y: 0 },
        currentHp: 10,
        currentMp: 1,
        spells: ['spell-strike'],
      },
      enemies: [{ id: 'enemy-a', cell: { x: 1, y: 0 }, currentHp: 8, currentMp: 1, spells: [] }],
    };

    const startResult = Harness.runAction(null, { op: 'start' }, input);
    if (!startResult.ok) {
      throw new Error(`startCombat failed: ${startResult.error}`);
    }
    const before = startResult.value as CombatState;
    const beforeProjection = Harness.projectState({ ok: true, value: before });

    const result = Harness.runCastSpell(before, 'spell-strike'); // no targetId
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // AP deducted, no HP changes.
    const afterActive = result.value.combatants.find((c) => c.id === 'player');
    expect(afterActive?.currentAp).toBe(
      before.combatants.find((c) => c.id === 'player')!.currentAp - 3
    );

    const afterEnemy = result.value.combatants.find((c) => c.id === 'enemy-a');
    expect(afterEnemy?.character.currentHp).toBe(8); // unchanged

    // Input state not mutated.
    expect(Harness.projectState({ ok: true, value: before })).toEqual(beforeProjection);
  });
});
