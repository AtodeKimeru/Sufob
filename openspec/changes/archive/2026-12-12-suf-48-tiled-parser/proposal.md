# Proposal

## Why

To support tactical combat boards and future zone transitions (SUF-5, SUF-10), the kernel requires a deterministic, headless Tiled JSON map parser and map content registry in `packages/kernel/src/map/tiled.ts` per ADR-002 §2.4 and §5 F4. Currently, the kernel defines `MapRules` and grid primitives but cannot ingest Tiled map assets or validate cross-map transition integrity.

## What Changes

- Add pure function `parseTiledMap(raw: unknown): ParseTiledMapResult` in `packages/kernel/src/map/tiled.ts` validating:
  - Dimensions (`width`, `height` in `[1, 256]`, positive `tilewidth`, `tileheight`).
  - Required custom properties (`mapId` matching regex `^[a-z0-9]+(-[a-z0-9]+)*$`, `mapClass: "combat" | "overworld"`).
  - Tile layers: `ground` (visual contract validated), `collision` (Uint8Array, flip flags stripped via `0x0FFFFFFF`), `los` (Uint8Array, flip flags stripped via `0x0FFFFFFF`).
  - Object layers: `exits` (all maps), `spawns-team-a` (required on combat maps), `spawns-team-b` (required on combat maps).
  - Object rules: reject template objects, reject non-point objects, integer cell conversion (`Math.floor(px / tilewidth)`), bounds checks, intra-layer cell uniqueness, and disjoint spawn candidate cells.
  - Total ordering: `exits` sorted by `(trigger.y, trigger.x)` ascending; `teamASpawns` and `teamBSpawns` sorted by `(y, x)` ascending.
  - Return typed error union on malformed inputs (never throws).
- Add pure function `createMapRegistry(maps: readonly MapRules[]): MapRegistryResult` in `packages/kernel/src/map/tiled.ts` validating:
  - Insertion-order traversal and unique `mapId` validation across maps (`duplicate-map-id`).
  - Cross-map exit validation in precedence order: `missing-target-map`, `entry-out-of-bounds`, `entry-blocked`.
  - Return immutable `MapRegistry` instance on success with `get(mapId)`, `has(mapId)`, and `list()` operations.
- Export types and functions from `packages/kernel/src/map/index.ts` and `packages/kernel/src/index.ts`.
- Fixture test suites in `fixtures/grid/tiled-contract.json` and `fixtures/grid/registry.json`.

### Out of Scope

- View-layer parsing and rendering (`MapVisuals` and PixiJS tilemap belong to view layer, ADR-002 F5/F6).
- Production map files under `content/maps/` (authored by world-progression-designer in F9).
- File/network I/O (kernel receives parsed JSON objects in memory).
- Runtime encounter transitions or combat trigger logic (owned by `world-and-encounters`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `grid`: Adds requirements for Tiled JSON map rules parsing (`parseTiledMap`), layer and object validation, coordinate conversion, and content registry (`createMapRegistry`) per ADR-002 §2.4 and §5 F4.

## Impact

- Affected modules: `packages/kernel/src/map/types.ts`, `packages/kernel/src/map/tiled.ts`, `packages/kernel/src/map/index.ts`, `packages/kernel/src/index.ts`.
- Test fixtures: `fixtures/grid/tiled-contract.json` and `fixtures/grid/registry.json`.
- Zero DOM or browser dependencies; strictly pure TypeScript.
