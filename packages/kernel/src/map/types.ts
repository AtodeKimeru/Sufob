/**
 * `MapRules` type per ADR-002 §2.4 D4 and OpenSpec change `combat-grid-board` D2.
 *
 * Type only — no parser, no pixel field, no float retained. The board consumes
 * only `mapClass`, `width`, `height` and `collision`. `Cell` values inside
 * `exits` and spawn arrays are integers. Spawn `(y, x)` ordering is enforced by
 * the Tiled parser (ADR-002 F4), not by the kernel: no kernel function builds,
 * sorts or validates `MapRules`.
 */

import type { Cell } from '../grid/cell';
import type { MobGroupAnchor } from '../world/types';

export type MapClass = 'combat' | 'overworld';

export type Exit = {
  trigger: Cell;
  targetMapId: string;
  entry: Cell;
};

export type MapRules = {
  mapId: string;
  mapClass: MapClass;
  width: number;
  height: number;
  collision: Uint8Array;
  blocksLoS: Uint8Array;
  exits: Exit[];
  teamASpawns: Cell[];
  teamBSpawns: Cell[];
  mobGroupAnchors: readonly MobGroupAnchor[];
};
