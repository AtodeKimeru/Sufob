/**
 * Pointer and keyboard gestures → typed combat commands (design-view D5).
 *
 * The mapper validates no rule: it does not check AP, spell knowledge, range,
 * whose turn it is, or line of sight. Turn ownership is gated by the caller and
 * kernel rejections surface in the log. "Living enemy" is target picking, which
 * the `combat-view` spec assigns to this module.
 *
 * Pure: no DOM, no kernel state, no mutation.
 */

import type { Cell } from '@sufob/kernel';
import type { Projection } from '../projection';
import type { CombatCommand } from './commands';

/**
 * Keys that end the turn. `' '`/`'Spacebar'` differ across engines and `'Enter'`
 * is a natural confirm; this is a view constant, not a game rule.
 */
export const END_TURN_KEYS: readonly string[] = Object.freeze([' ', 'Spacebar', 'Enter']);

export type OccupantLookup = (
  cell: Cell
) => { readonly id: string; readonly living: boolean } | undefined;

export type InputContext = {
  readonly projection: Projection;
  readonly playerId: string;
  readonly selectedSpellId: string | null;
  readonly occupantAt: OccupantLookup;
};

export type PointerMapping = { readonly cell: Cell; readonly command: CombatCommand | null };

/**
 * Maps canvas pixels to a cell plus (when a spell is selected and the cell holds
 * a living non-player combatant) a `castSpell` command. Returns `null` outside
 * the board.
 */
export function mapPointer(px: number, py: number, ctx: InputContext): PointerMapping | null {
  const cell = ctx.projection.screenToGrid(px, py);
  if (cell === null) {
    return null;
  }

  const occupant = ctx.occupantAt(cell);
  const spellId = ctx.selectedSpellId;
  const command: CombatCommand | null =
    spellId !== null && occupant !== undefined && occupant.living && occupant.id !== ctx.playerId
      ? { kind: 'castSpell', spellId, targetId: occupant.id }
      : null;

  return { cell, command };
}

/** Maps a pressed key to a command; `null` when the key is not bound. */
export function mapKey(key: string, _ctx: InputContext): CombatCommand | null {
  return END_TURN_KEYS.includes(key) ? { kind: 'endTurn' } : null;
}
