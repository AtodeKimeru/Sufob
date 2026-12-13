/**
 * Map module barrel — ADR-002 §2.4 D4 / §5 F4.
 *
 * Re-exports map types, Tiled JSON parser, and content registry.
 */

export type { Cell } from '../grid/cell';
export type { Exit, MapClass, MapRules } from './types';
export type {
  MapRegistry,
  ParseTiledMapResult,
  MapRegistryResult,
  ParseTiledMapError,
  MapRegistryError,
} from './tiled';
export { parseTiledMap, createMapRegistry } from './tiled';
