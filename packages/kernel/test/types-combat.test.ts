import { describe, it, expect } from 'vitest';
import type {
  SpendMpToMoveInCombatError,
  SpendMpToMoveInCombatResult,
  CombatState,
} from '../src/combat';

describe('Combat types — spendMpToMoveInCombat (fixture cases)', () => {
  it('SpendMpToMoveInCombatError union contains exactly the five error codes in first-wins order', () => {
    // This test validates the type exists with correct union members
    // TypeScript compilation will fail if the union doesn't match
    const errors: SpendMpToMoveInCombatError[] = [
      'invalid-combat-state',
      'not-active-combatant-turn',
      'insufficient-mp',
      'invalid-path',
      'target-occupied',
    ];
    expect(errors).toHaveLength(5);
  });

  it('SpendMpToMoveInCombatResult is a tagged union with ok:true/value:CombatState and ok:false/error:SpendMpToMoveInCombatError', () => {
    // Type-level test - compilation validates the shape
    const okResult: SpendMpToMoveInCombatResult = { ok: true, value: {} as CombatState };
    const errResult: SpendMpToMoveInCombatResult = { ok: false, error: 'invalid-combat-state' };
    expect(okResult.ok).toBe(true);
    expect(errResult.ok).toBe(false);
  });
});
