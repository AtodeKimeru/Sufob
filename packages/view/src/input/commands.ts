/**
 * Typed combat commands shared by input, HUD and the game loop (design-view D5).
 *
 * `selectSpell` is a view-UI command (it changes the current selection only);
 * `KernelCombatCommand` is the subset that is applied to kernel state.
 */
import type { Cell } from '@sufob/kernel';

export type CombatCommand =
  | { readonly kind: 'selectSpell'; readonly spellId: string }
  | { readonly kind: 'castSpell'; readonly spellId: string; readonly targetId: string }
  | { readonly kind: 'move'; readonly path: readonly Cell[] }
  | { readonly kind: 'endTurn' };

export type KernelCombatCommand = Exclude<CombatCommand, { readonly kind: 'selectSpell' }>;
