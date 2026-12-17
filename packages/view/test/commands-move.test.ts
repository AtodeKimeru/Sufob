import type { Cell } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import type { CombatCommand, KernelCombatCommand } from '../src/input/commands';

const PATH: readonly Cell[] = [
  { x: 3, y: 4 },
  { x: 3, y: 5 },
];

describe('CombatCommand move variant', () => {
  it('carries a Cell[] path under the move tag', () => {
    const command: CombatCommand = { kind: 'move', path: PATH };

    expect(command.kind).toBe('move');
    if (command.kind === 'move') {
      expect(command.path).toEqual(PATH);
      expect(command.path).toHaveLength(2);
    }
  });

  it('is assignable to KernelCombatCommand', () => {
    const command: KernelCombatCommand = { kind: 'move', path: PATH };

    expect(command).toEqual({ kind: 'move', path: PATH });
  });

  it('round-trips through JSON with kind, order and length intact', () => {
    const command: CombatCommand = { kind: 'move', path: PATH };

    const serialized = JSON.stringify(command);
    const restored: unknown = JSON.parse(serialized);

    expect(restored).toEqual({ kind: 'move', path: PATH });
    expect((restored as CombatCommand).kind).toBe('move');
  });

  it('accepts an empty path at the type level (the kernel rejects it)', () => {
    const command: KernelCombatCommand = { kind: 'move', path: [] };

    expect(command.kind).toBe('move');
    expect(command.path).toEqual([]);
  });
});
