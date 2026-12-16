/**
 * World and Encounters event types — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Pure TypeScript event types for overworld state changes and mob group engagement.
 */

import type { Cell } from '../../grid/cell';

/**
 * OverworldState is defined by the `overworld-phase` spec; re-exported here for
 * world/encounters consumers.
 */
export type { OverworldState } from '../../overworld-phase/types';

/**
 * MobGroupView is the public view of a mob group for queries.
 */
export type MobGroupView = {
  readonly groupId: string;
  readonly cell: Cell;
  readonly available: boolean;
  readonly respawnTurnsRemaining: number | null;
  readonly monsterTemplateIds: readonly string[];
};

/**
 * EngageResult contains the combat setup data returned on successful engagement.
 */
export type EngageResult = {
  readonly combatMapId: string;
  readonly spawnCandidates: readonly Cell[];
  readonly playerStartCell: Cell;
};

/**
 * EngageError codes returned by engageMobGroup in precedence order.
 */
export type EngageError =
  | 'mob-group-not-found'
  | 'mob-group-unavailable'
  | 'combat-map-not-found'
  | 'no-spawn-candidates'
  | 'player-defeated';

/**
 * EngageResultEnvelope discriminates success and error cases.
 */
export type EngageResultEnvelope =
  | { readonly ok: true; readonly value: EngageResult }
  | { readonly ok: false; readonly error: EngageError };

/**
 * Overworld event types
 */
export type OverworldEvent =
  | {
      readonly type: 'MobGroupEngaged';
      readonly mapId: string;
      readonly groupId: string;
      readonly combatMapId: string;
      readonly playerCharacterId: string;
      readonly spawnCandidates: readonly Cell[];
    }
  | {
      readonly type: 'OverworldStateChanged';
      readonly mapId: string;
      readonly groupId: string;
    };

/**
 * Overworld command types
 */
export type OverworldCommand =
  | {
      readonly type: 'queryMobGroups';
      readonly mapId: string;
    }
  | {
      readonly type: 'engageMobGroup';
      readonly mapId: string;
      readonly groupId: string;
      readonly playerCharacterId: string;
    }
  | {
      readonly type: 'advanceOverworldTurn';
    };
