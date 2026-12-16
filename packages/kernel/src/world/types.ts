/**
 * World and Encounters types — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Pure TypeScript types for overworld state, mob group anchors, and engagement.
 * No runtime code, only type definitions.
 */

import type { Cell } from '../grid/cell';

/**
 * MobGroupAnchor represents a static monster group position on an overworld map.
 * Parsed from the `mob-groups` object layer in Tiled.
 */
export type MobGroupAnchor = {
  readonly cell: Cell;
  readonly groupId: string;
  readonly monsterTemplateIds: readonly string[];
  readonly respawnTurns: number;
  readonly direction: 'N' | 'E' | 'S' | 'W';
};

/**
 * MonsterGroup is defined by the `overworld-phase` spec; re-exported here for
 * world/encounters consumers.
 */
export type { MonsterGroup } from '../overworld-phase/types';
