/**
 * Tiled JSON map rules parser and content registry per ADR-002 §2.4 D4 / §5 F4.
 *
 * Pure TypeScript, headless, zero DOM/canvas dependencies. Never throws;
 * returns discriminated result unions { ok: true, value } | { ok: false, error }.
 */

import type { Cell } from '../grid/cell';
import { cellInBounds } from '../grid/cell';
import type { Exit, MapRules } from './types';
import type { MobGroupAnchor } from '../world/types';

const MAX_DIMENSION = 256;
const FLIP_MASK = 0x0fffffff;
const MAP_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MOB_GROUP_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type ParseTiledMapError =
  | 'invalid-map-structure'
  | 'invalid-map-dimensions'
  | 'invalid-map-property'
  | 'missing-required-layer'
  | 'invalid-layer-data'
  | 'template-objects-forbidden'
  | 'non-point-object'
  | 'invalid-exit-properties'
  | 'object-out-of-bounds'
  | 'duplicate-cell-in-layer'
  | 'overlapping-spawn-cells'
  | 'invalid-mob-group-properties';

type ParseTiledMapResult =
  { ok: true; value: MapRules } | { ok: false; error: { code: ParseTiledMapError } };

type MapRegistryError =
  'duplicate-map-id' | 'missing-target-map' | 'entry-out-of-bounds' | 'entry-blocked';

type MapRegistryResult =
  | { ok: true; value: MapRegistry }
  | {
      ok: false;
      error: { code: MapRegistryError; mapId?: string; targetMapId?: string; cell?: Cell };
    };

export type MapRegistry = {
  readonly mapIds: readonly string[];
  has(mapId: string): boolean;
  get(mapId: string): MapRules | undefined;
  list(): readonly string[];
};

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function fail<C extends ParseTiledMapError>(code: C): ParseTiledMapResult {
  return { ok: false, error: { code } };
}

function parseLayerData(data: unknown, width: number, height: number): Uint8Array | undefined {
  if (!Array.isArray(data)) return undefined;
  const cellCount = width * height;
  if (data.length !== cellCount) return undefined;
  const out = new Uint8Array(cellCount);
  for (let i = 0; i < cellCount; i++) {
    const gid = data[i];
    if (typeof gid !== 'number' || !Number.isInteger(gid)) return undefined;
    out[i] = (gid & FLIP_MASK) !== 0 ? 1 : 0;
  }
  return out;
}

function findLayer(raw: Record<string, unknown>, name: string, type: string): unknown {
  const layers = raw['layers'];
  if (!Array.isArray(layers)) return undefined;
  for (const layer of layers) {
    if (typeof layer !== 'object' || layer === null) continue;
    const l = layer as Record<string, unknown>;
    if (l['name'] === name && l['type'] === type) return l;
  }
  return undefined;
}

function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

function parsePoint(
  obj: Record<string, unknown>,
  tilewidth: number,
  tileheight: number
): Cell | 'template' | 'nonpoint' | undefined {
  if (obj['template'] !== undefined) return 'template';
  const point = obj['point'];
  const widthProp = obj['width'];
  const heightProp = obj['height'];
  if (
    point === false ||
    (widthProp !== undefined && widthProp !== 0) ||
    (heightProp !== undefined && heightProp !== 0)
  ) {
    return 'nonpoint';
  }
  const x = obj['x'];
  const y = obj['y'];
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  return { x: Math.floor(x / tilewidth), y: Math.floor(y / tileheight) };
}

function parseMobGroupAnchor(
  obj: Record<string, unknown>,
  tilewidth: number,
  tileheight: number
): MobGroupAnchor | 'template' | 'nonpoint' | 'invalid-props' | undefined {
  if (obj['template'] !== undefined) return 'template';
  const point = obj['point'];
  const widthProp = obj['width'];
  const heightProp = obj['height'];
  if (
    point === false ||
    (widthProp !== undefined && widthProp !== 0) ||
    (heightProp !== undefined && heightProp !== 0)
  ) {
    return 'nonpoint';
  }
  const x = obj['x'];
  const y = obj['y'];
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;

  const groupId = obj['groupId'];
  const monsterTemplateIds = obj['monsterTemplateIds'];
  const respawnTurns = obj['respawnTurns'];
  const direction = obj['direction'];

  if (
    typeof groupId !== 'string' ||
    !MOB_GROUP_ID_RE.test(groupId) ||
    !Array.isArray(monsterTemplateIds) ||
    monsterTemplateIds.length === 0 ||
    !monsterTemplateIds.every((id) => typeof id === 'string' && MOB_GROUP_ID_RE.test(id)) ||
    !isPositiveInteger(respawnTurns)
  ) {
    return 'invalid-props';
  }

  const dir: 'N' | 'E' | 'S' | 'W' =
    direction === 'N' || direction === 'E' || direction === 'S' || direction === 'W'
      ? direction
      : 'S';

  return {
    cell: { x: Math.floor(x / tilewidth), y: Math.floor(y / tileheight) },
    groupId,
    monsterTemplateIds: monsterTemplateIds as readonly string[],
    respawnTurns: respawnTurns as number,
    direction: dir,
  };
}

function parseTiledMap(raw: unknown): ParseTiledMapResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('invalid-map-structure');
  }
  const r = raw as Record<string, unknown>;

  const mapId = r['mapId'];
  const mapClass = r['mapClass'];
  const width = r['width'];
  const height = r['height'];
  const tilewidth = r['tilewidth'];
  const tileheight = r['tileheight'];

  if (!isIntegerInRange(width, 1, MAX_DIMENSION) || !isIntegerInRange(height, 1, MAX_DIMENSION)) {
    return fail('invalid-map-dimensions');
  }
  if (!isPositiveInteger(tilewidth) || !isPositiveInteger(tileheight)) {
    return fail('invalid-map-dimensions');
  }
  if (typeof mapId !== 'string' || !MAP_ID_RE.test(mapId)) {
    return fail('invalid-map-property');
  }
  if (mapClass !== 'combat' && mapClass !== 'overworld') {
    return fail('invalid-map-property');
  }

  // Required tile layers
  const groundLayer = findLayer(r, 'ground', 'tilelayer');
  const collisionLayer = findLayer(r, 'collision', 'tilelayer');
  const losLayer = findLayer(r, 'los', 'tilelayer');
  if (!groundLayer || !collisionLayer || !losLayer) {
    return fail('missing-required-layer');
  }

  const groundData = parseLayerData(
    (groundLayer as Record<string, unknown>)['data'],
    width,
    height
  );
  const collisionData = parseLayerData(
    (collisionLayer as Record<string, unknown>)['data'],
    width,
    height
  );
  const losData = parseLayerData((losLayer as Record<string, unknown>)['data'], width, height);
  if (groundData === undefined || collisionData === undefined || losData === undefined) {
    return fail('invalid-layer-data');
  }

  // Objects live at the top level of the Tiled export (not objectgroup layers).
  const topObjects = r['objects'];
  const allObjects = Array.isArray(topObjects)
    ? topObjects.filter((o): o is Record<string, unknown> => typeof o === 'object' && o !== null)
    : [];

  const hasExits = allObjects.some((o) => o['type'] === 'exit');
  if (!hasExits) return fail('missing-required-layer');

  const exitObjects = allObjects.filter((o) => o['type'] === 'exit');
  const spawnObjectsA = allObjects.filter((o) => o['type'] === 'spawn' && o['team'] === 'a');
  const spawnObjectsB = allObjects.filter((o) => o['type'] === 'spawn' && o['team'] === 'b');
  const mobGroupObjects = allObjects.filter((o) => o['type'] === 'mob-group');

  const exits: Exit[] = [];
  const seenCells = new Set<string>();

  for (const obj of exitObjects) {
    const pt = parsePoint(obj, tilewidth, tileheight);
    if (pt === 'template') return fail('template-objects-forbidden');
    if (pt === 'nonpoint') return fail('non-point-object');
    if (pt === undefined) return fail('non-point-object');
    if (!cellInBounds(pt, { width, height })) return fail('object-out-of-bounds');
    const key = cellKey(pt);
    if (seenCells.has(key)) return fail('duplicate-cell-in-layer');
    seenCells.add(key);

    const targetMapId = obj['targetMapId'];
    const targetCell = obj['targetCell'];
    const entryX = obj['entryX'];
    const entryY = obj['entryY'];
    let entry: Cell | undefined;
    if (typeof entryX === 'number' && typeof entryY === 'number') {
      entry = { x: Math.floor(entryX / tilewidth), y: Math.floor(entryY / tileheight) };
    } else if (targetCell && typeof targetCell === 'object' && !Array.isArray(targetCell)) {
      const tc = targetCell as Record<string, unknown>;
      if (typeof tc.x === 'number' && typeof tc.y === 'number') {
        entry = { x: Math.floor(tc.x as number), y: Math.floor(tc.y as number) };
      }
    }
    if (typeof targetMapId !== 'string' || entry === undefined) {
      return fail('invalid-exit-properties');
    }
    exits.push({ trigger: pt, targetMapId, entry });
  }

  const spawnsA: Cell[] = [];
  const spawnsB: Cell[] = [];
  const spawnCellsA = new Set<string>();
  const spawnCellsB = new Set<string>();

  for (const obj of spawnObjectsA) {
    const pt = parsePoint(obj, tilewidth, tileheight);
    if (pt === 'template') return fail('template-objects-forbidden');
    if (pt === 'nonpoint' || pt === undefined) return fail('non-point-object');
    if (!cellInBounds(pt, { width, height })) return fail('object-out-of-bounds');
    const key = cellKey(pt);
    if (spawnCellsA.has(key)) return fail('duplicate-cell-in-layer');
    spawnCellsA.add(key);
    spawnsA.push(pt);
  }

  for (const obj of spawnObjectsB) {
    const pt = parsePoint(obj, tilewidth, tileheight);
    if (pt === 'template') return fail('template-objects-forbidden');
    if (pt === 'nonpoint' || pt === undefined) return fail('non-point-object');
    if (!cellInBounds(pt, { width, height })) return fail('object-out-of-bounds');
    const key = cellKey(pt);
    if (spawnCellsB.has(key)) return fail('duplicate-cell-in-layer');
    if (spawnCellsA.has(key)) return fail('overlapping-spawn-cells');
    spawnCellsB.add(key);
    spawnsB.push(pt);
  }

  // Parse mob-group objects (only on overworld maps)
  const mobGroupAnchors: MobGroupAnchor[] = [];
  const mobGroupCells = new Set<string>();

  for (const obj of mobGroupObjects) {
    const anchor = parseMobGroupAnchor(obj, tilewidth, tileheight);
    if (anchor === 'template') return fail('template-objects-forbidden');
    if (anchor === 'nonpoint') return fail('non-point-object');
    if (anchor === 'invalid-props') return fail('invalid-mob-group-properties');
    if (anchor === undefined) return fail('non-point-object');
    if (!cellInBounds(anchor.cell, { width, height })) return fail('object-out-of-bounds');
    const key = cellKey(anchor.cell);
    if (mobGroupCells.has(key)) return fail('duplicate-cell-in-layer');
    mobGroupCells.add(key);
    mobGroupAnchors.push(anchor);
  }

  // Overworld maps don't require spawns; combat maps do
  if (mapClass === 'combat' && (spawnsA.length === 0 || spawnsB.length === 0))
    return fail('missing-required-layer');

  exits.sort((a, b) => a.trigger.y - b.trigger.y || a.trigger.x - b.trigger.x);
  spawnsA.sort((a, b) => a.y - b.y || a.x - b.x);
  spawnsB.sort((a, b) => a.y - b.y || a.x - b.x);
  mobGroupAnchors.sort((a, b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x);

  return {
    ok: true,
    value: {
      mapId,
      mapClass,
      width,
      height,
      collision: collisionData,
      blocksLoS: losData,
      exits,
      teamASpawns: spawnsA,
      teamBSpawns: spawnsB,
      mobGroupAnchors: Object.freeze(mobGroupAnchors),
    },
  };
}

function registryFail(
  code: MapRegistryError,
  mapId?: string,
  targetMapId?: string,
  cell?: Cell
): MapRegistryResult {
  const err: { code: MapRegistryError; mapId?: string; targetMapId?: string; cell?: Cell } = {
    code,
  };
  if (mapId !== undefined) err.mapId = mapId;
  if (targetMapId !== undefined) err.targetMapId = targetMapId;
  if (cell !== undefined) err.cell = cell;
  return { ok: false, error: err };
}

function createMapRegistry(maps: readonly MapRules[]): MapRegistryResult {
  const seen = new Set<string>();
  for (const m of maps) {
    if (seen.has(m.mapId)) return registryFail('duplicate-map-id', m.mapId);
    seen.add(m.mapId);
  }

  const byId = new Map<string, MapRules>();
  for (const m of maps) byId.set(m.mapId, m);

  for (const m of maps) {
    for (const exit of m.exits) {
      const target = byId.get(exit.targetMapId);
      if (!target) return registryFail('missing-target-map', m.mapId, exit.targetMapId);
      if (!cellInBounds(exit.entry, target))
        return registryFail('entry-out-of-bounds', m.mapId, undefined, exit.entry);
      const index = exit.entry.y * target.width + exit.entry.x;
      if (target.collision[index] === 1)
        return registryFail('entry-blocked', m.mapId, undefined, exit.entry);
    }
  }

  const mapIds = maps.map((m) => m.mapId);
  const registry: MapRegistry = Object.freeze({
    mapIds: Object.freeze([...mapIds]),
    has: (mapId: string): boolean => byId.has(mapId),
    get: (mapId: string): MapRules | undefined => byId.get(mapId),
    list: (): readonly string[] => Object.freeze([...mapIds]),
  });
  return { ok: true, value: Object.freeze(registry) };
}

export { parseTiledMap, createMapRegistry };
export type { ParseTiledMapResult, MapRegistryResult };
export type { ParseTiledMapError, MapRegistryError };
