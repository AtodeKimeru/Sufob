/**
 * World and Encounters event types — ADR-002 §5 F8 / OpenSpec change `suf-49-overworld-mob-groups`
 *
 * Pure TypeScript event types for overworld state changes and mob group engagement.
 */

import type { Cell } from '../../grid/cell';
import type { MobGroupAnchor } from '../types';

/**
 * MobGroupState tracks the dynamic state of a single mob group in the overworld.
 */
export type MobGroupState = {
  readonly groupId: string;
  readonly mapId: string;
  readonly anchor: MobGroupAnchor;
  readonly available: boolean;
  readonly respawnTimer: number; // 0 when available, >0 when respawning
};

/**
 * OverworldState holds the complete state of the overworld map.
 */
export type OverworldState = {
  readonly currentMapId: string;
  readonly playerPosition: Cell;
  readonly mobGroups: readonly MobGroupState[];
  readonly currentMapRules: {
    readonly mapId: string;
    readonly mapClass: 'combat' | 'overworld';
    readonly width: number;
    readonly height: number;
    readonly collision: Uint8Array;
    readonly blocksLoS: Uint8Array;
    readonly exits: readonly {
      readonly trigger: Cell;
      readonly targetMapId: string;
      readonly entry: Cell;
    }[];
    readonly teamASpawns: readonly Cell[];
    readonly teamBSpawns: readonly Cell[];
    readonly mobGroupAnchors: readonly MobGroupAnchor[];
  };
};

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
