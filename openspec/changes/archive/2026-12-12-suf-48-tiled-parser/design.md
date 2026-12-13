# Design

## Context

The kernel provides grid primitives and map types (`Cell`, `GridBounds`, `MapRules`, `Exit`, `MapClass`) under `packages/kernel/src/grid/` and `packages/kernel/src/map/types.ts`. However, there is currently no parser to convert Tiled JSON map exports into `MapRules`, nor a content registry to validate cross-map exit links and enforce unique map IDs across loaded content.

Per ADR-002 §2.4 D4 and §5 F4, the kernel must provide:
1. `parseTiledMap(raw: unknown): ParseTiledMapResult` in `packages/kernel/src/map/tiled.ts`
2. `createMapRegistry(maps: readonly MapRules[]): MapRegistryResult` in `packages/kernel/src/map/tiled.ts`

This change does not touch the simulation contract: map parsing and map registry validation are pure read-only ingestion and validation functions that emit no commands, no events, modify no combat/state-machine phases, and alter no save envelopes. It is therefore not architectural; `simulation-architect` is not required and there is no `kernel-contract` delta.

See `proposal.md` for problem motivation and scope boundaries.

## Goals / Non-Goals

**Goals:**
- Pure TypeScript, deterministic, headless Tiled JSON map rules parser with zero DOM or browser dependencies.
- Strict validation of map dimensions (integers in `[1, 256]`), tile dimensions, map-level custom properties (`mapId`, `mapClass`), and required layers.
- Strict extraction of binary `collision` and `blocksLoS` masks with tile flip flags masked via `0x0FFFFFFF`.
- Object layer parsing (`exits`, `spawns-team-a`, `spawns-team-b`): reject templates, reject non-point objects, integer cell conversion via `Math.floor(pixel / tileSize)`, bounds checks, intra-layer cell uniqueness, and disjoint spawn sets between teams.
- Canonical sorting: `exits` sorted by `(trigger.y, trigger.x)` ascending; spawn points sorted by `(y, x)` ascending.
- Pure content registry constructing an immutable `MapRegistry` with ordered validation: `duplicate-map-id`, followed by exits checked for `missing-target-map`, `entry-out-of-bounds`, and `entry-blocked`.
- Typed error unions on failure, never throwing runtime exceptions.
- 100% fixture-driven test coverage via `fixtures/grid/tiled-contract.json` and `fixtures/grid/registry.json`.

**Non-Goals:**
- Visual layer rendering or `MapVisuals` parsing (owned by view layer in ADR-002 F5/F6).
- File system or network I/O (`parseTiledMap` receives in-memory parsed JSON objects).
- Runtime encounter transitions or combat trigger logic (owned by `world-and-encounters`).
- Dynamic runtime map mutation.

## Decisions

### 1. Separation of Rule Parsing from Visual Data
- **Decision:** `parseTiledMap` constructs strictly `MapRules` discarding all pixel coordinates, tileset references, image assets, and visual layer GIDs.
- **Rationale:** Aligns with ADR-002 §2.4 D4. Kernel determinism requires integer cell coordinates and dense Uint8Array buffers. The view layer independently extracts `MapVisuals` from the same JSON export without kernel coupling.

### 2. Comprehensive Type Safety and Error Union Design
- **Decision:** `parseTiledMap` and `createMapRegistry` return discriminated unions `{ ok: true, value: T } | { ok: false, error: E }` and never throw on malformed input.
- **Rationale:** Map content authoring is prone to manual configuration defects. Returning explicit, typed error structures with actionable diagnostic properties (layer name, object id, cell coordinates, missing property name) allows tests and higher-level tooling to cleanly report errors without unhandled exceptions.

Error codes for `ParseTiledMapError`:
- `'invalid-map-structure'`: root input is not a non-null object.
- `'invalid-map-dimensions'`: non-integer, non-positive, or exceeds 256 for width/height or tilewidth/tileheight.
- `'invalid-map-property'`: missing, malformed, or invalid type for `mapId` (regex `^[a-z0-9]+(-[a-z0-9]+)*$`) or `mapClass` (`'combat' | 'overworld'`).
- `'missing-required-layer'`: missing `ground`, `collision`, `los`, `exits`, or on combat maps `spawns-team-a` / `spawns-team-b`.
- `'invalid-layer-data'`: tile layer has invalid type, missing/non-integer/mismatched `data` length (`!== width * height`).
- `'template-objects-forbidden'`: object uses external template (`template` property present).
- `'non-point-object'`: object is not a point (`point !== true` or non-zero width/height).
- `'invalid-exit-properties'`: missing or malformed required properties on exit objects (`targetMapId`, `entryX`, `entryY`).
- `'object-out-of-bounds'`: converted integer cell falls outside `[0, width)` or `[0, height)`.
- `'duplicate-cell-in-layer'`: two objects within the same object layer map to the same cell.
- `'overlapping-spawn-cells'`: a cell in `spawns-team-a` is also present in `spawns-team-b`.

Error codes for `MapRegistryError`:
- `'duplicate-map-id'`: multiple maps share the same `mapId`.
- `'missing-target-map'`: an exit references a `targetMapId` not found in the registry.
- `'entry-out-of-bounds'`: an exit references an entry cell outside the target map's bounds.
- `'entry-blocked'`: an exit references an entry cell whose target map `collision` tile is 1.

### 3. Bitmask Filtering of GID Flip Flags
- **Decision:** Apply bitwise AND `gid & 0x0FFFFFFF` to tile layer GIDs before checking for occupancy.
- **Rationale:** Tiled stores horizontal (bit 31), vertical (bit 30), and diagonal (bit 29) flip flags in the upper bits of the 32-bit GID. Masking out these bits ensures flipped tiles correctly evaluate as non-zero occupied cells in `collision` and `blocksLoS`.

### 4. Deterministic Total Ordering
- **Decision:**
  - `exits` array is sorted ascending by `(trigger.y, trigger.x)`: `a.trigger.y - b.trigger.y || a.trigger.x - b.trigger.x`.
  - `teamASpawns` and `teamBSpawns` arrays are sorted ascending by `(y, x)`: `a.y - b.y || a.x - b.x`.
  - Content registry checks maps in input insertion order, and exit validation checks exits in their sorted order.
- **Rationale:** ADR-002 §2.7 D7 mandates total ordering for reproducibility, deterministic replays, and fixture-matching without relying on JS engine object key iteration or arbitrary array order.

### 5. Content Registry Precedence Order
- **Decision:** As specified in ADR-002 §2.4, exit validation checks are evaluated in exact precedence order:
  1. `missing-target-map`
  2. `entry-out-of-bounds`
  3. `entry-blocked`
  The first error encountered across maps (and across exits in map order) immediately stops validation and returns the failure.
- **Rationale:** Deterministic error reporting and predictable test failure assertions.

## Risks / Trade-offs

- **Risk:** Large maps (up to 256x256 = 65,536 cells) could incur memory overhead if copied redundantly.
  - **Mitigation:** Use dense `Uint8Array` allocations sized exactly to `width * height`, which takes only 64 KB per binary layer.
- **Risk:** Float coordinates in Tiled point objects might have edge precision issues.
  - **Mitigation:** ADR-002 explicitly mandates `Math.floor(x / tilewidth)` and `Math.floor(y / tileheight)` at the boundary. Coordinates become integers immediately upon parsing and remain integers throughout the kernel.
