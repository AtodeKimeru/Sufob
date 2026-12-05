# ADR-002: Grid Projection and Map Contract

- **Status:** Accepted (re-audited by adversarial-reviewer against `608c501..0678c1f` on 2026-12-05; no open blocking findings)
- **Date:** 2026-12-04
- **Owner:** simulation-architect
- **Jira:** SUF-21
- **Supersedes:** none
- **Related:** ADR-000 tooling bootstrap (boundary rules, §2.4 and §2.5), ADR-001 renderer (accepted, PixiJS v8), `docs/prd/scope-mvp.md` §4 item 3, `docs/spikes/importer.md` (not written yet)

## 1. Context

The PRD leaves combat grid geometry undecided. `docs/prd/scope-mvp.md` §4 item 3 lists square orthogonal, diamond isometric and hexagonal as candidates, and says the choice must land before map and art tooling are committed. `docs/prd/sufob-mvp.md` repeats the open item in its tech-stack table and in FR-11 ("Grid geometry ... is TBD during technical discovery"). Four things depend on the answer: map tooling, pathfinding, line of sight, and the view's projection module.

ADR-001 §2.3 already fixes the view side: a pure `projection` module in `packages/view` owns `gridToScreen`, `screenToGrid` and `depthKey`, with orthogonal and diamond isometric transforms specified. ADR-001 deliberately leaves the choice between them to this ADR and states that switching projection changes that module and the tile art, not the renderer. This ADR closes that gap and the three that follow it: map authoring, the Tiled layer contract, and the deterministic grid algorithms the kernel will implement.

No kernel grid code exists yet. `packages/kernel` contains character creation and integer floor division only, and `openspec/specs/` contains the `character-creation` and `kernel-contract` capabilities. This ADR is docs-only: it creates no package, no spec delta and no fixture. The first implementation change is F1 in §5.

**This decision is not backed by measurements.** The agent roster assigns ADR-002 to view-developer as proposer and simulation-architect as decider, "based on measured data" from the importer spike. That spike has not run. ADR-001 §1 records that no SUFOB measurement of bundle size, load time, RAM or frame time exists, and §2.6 lists picking and depth order as unrun checks (R1/R2). This ADR is therefore decided on structural grounds: the kernel needs an integer grid before combat work can start, and the projection is the reversible part. The decision and the process override are recorded in comment `10019` on SUF-21 (2026-12-04); the `mapClass` and overworld layer-set refinements are recorded in the SUF-21 description and the final acceptance comment. The spike later validates the choice (§5, F6) instead of making it.

**What "decided" means here.** Every coordinate convention, neighbour order, movement cost, tie-break, layer name, object field and corner policy below is normative. Where a rule belongs to another capability, this ADR names the owning spec and the constraint that spec must preserve, rather than leaving the interface open. Combat math (Tackle/Lock, damage, spell shapes), the encounter lifecycle, the save envelope and the renderer are out of scope; they are owned by `combat-rules`, `world-and-encounters`, ADR-003 and ADR-001 respectively.

## 2. Decision

### 2.1 D1: Logical grid

The kernel grid is a finite, square, orthogonal grid of unit cells.

| Property      | Decision                                                                      |
| ------------- | ----------------------------------------------------------------------------- |
| Coordinates   | Integer `(x, y)`; origin at the top-left cell                                 |
| Axes          | `x` increases east (right); `y` increases south (down)                        |
| Bounds        | `0 <= x < width`, `0 <= y < height`; no wraparound                            |
| Storage index | `i = y * width + x`, row-major                                                |
| Neighbours    | N `(x, y - 1)`, E `(x + 1, y)`, S `(x, y + 1)`, W `(x - 1, y)`, in that order |
| Movement      | 4-way only; no diagonal steps                                                 |
| Step cost     | 1 MP per orthogonal step; no terrain cost in the MVP                          |
| Occupancy     | At most one combatant per cell; a walkable cell may be occupied               |
| Dimensions    | Fixed per map; a combat never resizes the grid                                |
| Cell identity | The value `(x, y)`; never object identity or insertion order                  |
| Maximum size  | 256 × 256 cells (65,536 cells), a judgment call for dense arrays              |

- Out-of-bounds coordinates are not cells. They block movement and line of sight; no query wraps to the opposite edge.
- `width`, `height` and `width * height` are positive safe integers. The 256 × 256 cap is generous for screen-based combat maps and keeps the dense arrays and save payloads small; raising it is a spec change plus the parser constant, not a data migration.
- The grid is a rule structure, not a display structure. Kernel types and commands store integer cells only; no pixel value, floating-point position, diamond index or staggered index is retained in kernel state.
- One combatant per cell is a kernel invariant. ADR-001 §2.3 depends on it for `zIndex = depthKey(x, y) * 2 + layerOrder`; a second entity on a cell would need a third layer slot.
- "Adjacent" means orthogonally adjacent everywhere a movement or Tackle/Lock rule uses it. Spell area masks may contain diagonal offsets because they are defined as cell offsets in `combat-rules`; that does not create diagonal movement.

### 2.2 D2: MVP projection

The MVP renders the grid top-down orthogonal. Projection never changes the kernel grid.

- `gridToScreen(x, y) = (originX + x * tileSize, originY + y * tileSize)`.
- `screenToGrid(px, py) = (floor((px - originX) / tileSize), floor((py - originY) / tileSize))`, or "no cell" when the result is outside the map.
- `tileSize` is a positive integer view constant, initially 64, and equals the map's `tilewidth` so drawing and picking use the same unit. The MVP view requires square tiles (`tileWidth === tileHeight`); the kernel parser accepts any positive `tilewidth` and `tileheight` and converts pixels to cells generically, so rectangular tiles are a projection-module change, not a kernel change.
- `depthKey(x, y) = y * width + x`. Draw order is row-major, and `zIndex = depthKey * 2 + layerOrder` follows ADR-001 §2.3 with `layerOrder` 0 for ground and 1 for entities.
- The picking division is a view-only float operation. The result is floored to an integer cell before it becomes a Command, so the kernel never receives a fractional coordinate.
- Diamond 2:1 isometric is the deferred alternative, not a rejected one. ADR-001 §2.3 already specifies its transform (`x + y` rows) and depth key. Switching is a `projection` module change plus tile art, with no kernel change and no map re-export; the map stays orthogonal and the diamond look is a view transform, so it is a view-only PR that must pass picking tests for both projections.

**Why orthogonal for the MVP.** It removes depth sorting from the first playable build, makes picking a scale and offset, needs no isometric art before the combat loop is fun, and is Tiled's best-supported projection. The cost is visual: the MVP does not look like DOFUS. That cost is accepted because the DOFUS look is an art-direction goal, not a rule requirement, and the projection module keeps it reversible.

### 2.3 D3: Map tooling

Maps are authored in Tiled and exported as JSON.

- **Format.** Tiled JSON map, extension `.json`, under `content/maps/`, for example `content/maps/arena-01.json`. The `.tmj` alias is not used, so the existing `content/**/*.json` permission covers map files without a roster change. The example path does not exist yet; production maps under `content/maps/` are the target of F9, and F6 uses a spike map under `docs/spikes/`.
- **Required map fields.** `"type": "map"`, `"orientation": "orthogonal"`, `"infinite": false`, positive integer `width`, `height`, `tilewidth`, `tileheight`, and a map-level `mapClass` custom property of `"combat"` or `"overworld"`. The view's projection module requires `tilewidth === tileheight` in the MVP; the parser does not.
- **Tile layer data.** A JSON array of integers, which is Tiled's default CSV tile-layer format for JSON maps. `encoding` must be absent or `"csv"`; `base64` and any `compression` value are rejected, so the parser needs no decoder and stays dependency-free.
- **Version.** Every map records `tiledversion` as a `major.minor[.patch]` string. The loader parses the leading `major.minor`, requires at least `1.11`, and rejects a missing or malformed value. It also rejects unknown `orientation`, `infinite` or layer `type` values. Older schemas are not accepted silently.
- **Tilesets.** Embedded or external, resolved by the view. The rules parser does not read tileset contents; it only needs the layer `data`.
- **Ownership.** Map files are content, not code. `world-progression-designer` owns `content/**/*.json`.

**Why Tiled.** It supports orthogonal, diamond isometric, staggered isometric and hexagonal maps in one tool, so the deferred projection does not force a tool migration. It has object layers with typed properties, writes diffable JSON, is free and open source, and adds no runtime dependency. **LDtk is rejected** even though its IntGrid autotiling and world layout are better than Tiled's: LDtk deliberately omits isometric grids, so choosing it now would turn the deferred diamond option into a tooling migration. The cost is weaker autotiling; collision and LoS are painted by hand or with Tiled terrains. A custom editor is rejected because a solo developer has no time to build and maintain one.

### 2.4 D4: Tiled layer contract

A combat map (`mapClass: "combat"`) has six required top-level layers; an overworld map (`mapClass: "overworld"`) has the four non-spawn layers. Every layer is matched by exact name and case. A missing required layer, a duplicate name, a wrong layer type, a wrong `data` length, a missing or malformed `tiledversion`, a `tiledversion` older than 1.11, a missing or unknown `mapClass`, or an unknown `orientation`, `infinite` or layer `type` is a load error, not an empty default. Extra layers are ignored by the rules parser and may be used by the view; overworld-only layers, including mob-group anchors, belong to `world-and-encounters` (F8).

| Layer           | Tiled type    | Required    | Rule                                                                                      |
| --------------- | ------------- | ----------- | ----------------------------------------------------------------------------------------- |
| `ground`        | `tilelayer`   | all maps    | Visual only. The rules parser validates its presence and length but never reads its gids. |
| `collision`     | `tilelayer`   | all maps    | A non-empty tile (`(gid & 0x0FFFFFFF) !== 0`) blocks movement. Empty is passable.         |
| `los`           | `tilelayer`   | all maps    | A non-empty tile blocks line of sight. Empty is transparent.                              |
| `exits`         | `objectgroup` | all maps    | Point objects. Every point is an exit; the object's cell is the trigger.                  |
| `spawns-team-a` | `objectgroup` | combat maps | Point objects. Every point is a player-side combat placement cell.                        |
| `spawns-team-b` | `objectgroup` | combat maps | Point objects. Every point is an enemy-side combat placement cell.                        |

**Two binary layers, not one.** `collision` and `los` are independent so that cover and movement can differ. A low wall or a pit blocks movement but not sight; smoke or foliage blocks sight but not movement; a tall wall blocks both.

| Feature          | `collision` | `los`   | Walkable | Transparent |
| ---------------- | ----------- | ------- | -------- | ----------- |
| Floor            | empty       | empty   | yes      | yes         |
| Tall wall        | painted     | painted | no       | no          |
| Low wall / crate | painted     | empty   | no       | yes         |
| Pit / chasm      | painted     | empty   | no       | yes         |
| Smoke / foliage  | empty       | painted | yes      | no          |
| Closed door      | painted     | painted | no       | no          |
| Open door        | empty       | empty   | yes      | yes         |

Height-based LoS (a wall that blocks sight only above a certain height) is not in the MVP. It would need an integer height layer and a new rule; binary layers are the whole contract for now.

**Object layers.** The three object layers are dedicated: the object class field (`type`) is ignored, and every point object on the layer has the meaning in the table above. A non-point object on any of the three layers is a load error.

- `exits`: each point requires `targetMapId` (string slug), `entryX` (int) and `entryY` (int). Exits are one-way; a two-way transition is two exit objects, one on each map. Trigger timing (on enter, on interact) is owned by `world-and-encounters`; this ADR fixes only the trigger cell and the target. The roster names the target field `entryTile`; this ADR splits it into `entryX` and `entryY` so the cell is integer-typed, and `world-and-encounters` records the rename in its delta.
- `spawns-team-a` and `spawns-team-b`: required only on a combat map. No required properties; extra properties are allowed for future use. The parser accepts zero or more points; the encounter setup rejects a combat map unless each layer has at least one point, and rejects a spawn cell whose `collision` is 1.
- Multiple placement cells are allowed. The parser rejects two points on the same cell of one object layer and a cell used by both spawn layers, so the combined spawn candidates have distinct cells and `(y, x)` is a total order. Selecting among the remaining candidates is owned by `world-and-encounters` and must sort by `(y, x)` before choosing.
- `targetMapId` uses the same slug pattern as `mapId`. `entryX` and `entryY` are non-negative integers; the content registry checks them against the target map's bounds and `collision` layer once every map is loaded, because the parser sees one map at a time.
- `mapId` is a required map-level custom property, not the file name. It must match `^[a-z0-9]+(-[a-z0-9]+)*$` and be unique across loaded content; the content registry rejects a duplicate, so renaming a file cannot break a save that references the map.

**Load errors.** Beyond the layer, version and field checks above, the parser rejects a map with `width > 256` or `height > 256` (D1), any non-integer entry in a tile-layer `data` array, any object with a `template` field, and the duplicate-cell cases described above. Templates are rejected because resolving one needs file I/O and the parser is pure; a mapper must inline the object's properties.

**Content registry.** The registry is a pure function from the loaded `MapRules[]` to `MapRegistry` or a typed error, and F4 owns it. `MapRegistry` is keyed by `mapId`; iteration is the input order, and every consumer that needs an order sorts by `mapId`. The registry walks the input in order. For each map it checks `mapId` uniqueness against the maps already accepted, then each exit sorted by `(trigger.y, trigger.x)` for `missing-target-map`, `entry-out-of-bounds` and `entry-blocked`, in that order. The first failure wins and is returned as `{ code, mapId, cell? }`; the four codes are `duplicate-map-id`, `missing-target-map`, `entry-out-of-bounds` and `entry-blocked`. Every loaded map, combat or overworld, is validated, and an exit may target either class; `world-and-encounters` decides whether entering a combat map starts an encounter.

**Coordinate conversion.** Tile layers are row-major: `data[y * width + x]`. A point object's `x` and `y` are pixel coordinates stored as doubles; `cellX = floor(x / tilewidth)` and `cellY = floor(y / tileheight)`. The floor is a one-time content-boundary conversion, and `MapRules` stores only integers. An object is a point only when `point === true` and its `width` and `height` are 0; other objects on the three object layers are a load error. An object whose cell is outside the map is a load error.

**Property validation.** Object properties are Tiled's `[{ name, type, value }]` array. `int` properties must satisfy `Number.isInteger`; JSON `1` and `1.0` parse to the same number, so the parser cannot distinguish them and accepts both. `string` properties must be strings. Missing or wrong-typed required properties are load errors; extra properties are allowed so the owning spec can add fields without changing the parser.

**Flip flags.** Tiled stores flip flags in bits 29 to 31 and a hexagonal rotation flag in bit 28; the tile id is 28 bits. The rules parser masks every gid with `0x0FFFFFFF` before testing emptiness, so a flipped tile still blocks. The view keeps the raw gid, including flip flags, because it needs the flags to draw the tile. Valid orthogonal Tiled output never sets bit 28, so the mask is safe; a fixture with all three flip flags must still classify as non-empty.

**Parsed shape.** The rule parser and the visual reader are separate, so pixel data never enters a kernel type:

- `MapRules` (kernel): `mapId`, `mapClass` (`"combat" | "overworld"`), `width`, `height`, `collision` (`Uint8Array`, 1 = blocks movement), `blocksLoS` (`Uint8Array`, 1 = blocks sight), `exits`, `teamASpawns`, `teamBSpawns`. `Cell` is `{ x: number; y: number }` with integer fields; an exit is `{ trigger: Cell; targetMapId: string; entry: Cell }`; `exits` is sorted by `(trigger.y, trigger.x)` and each spawn array by `(y, x)`. An overworld map has empty spawn arrays. No pixel value or float is retained.
- `MapVisuals` (view): `mapId`, `width`, `height`, `tileWidth`, `tileHeight`, the raw `ground` gids including flip flags, the tileset references and any extra tile layers in map order. `width` and `height` are map metadata, not pixel data; `depthKey` and the outside-map picking test need them. The kernel never imports or returns this value.

The rule parser is `packages/kernel/src/map/tiled.ts`: a pure function from an already-parsed JSON value to `MapRules`, with no file or network I/O. The visual reader is `packages/view/src/map/visuals.ts`: a pure function from the same JSON to `MapVisuals`. Both are tested without a DOM. The layer contract is the shared surface; the kernel validates collision, LoS, exits and spawns, and the view reads only visual layers. The view never computes collision or LoS.

### 2.5 D5: Pathfinding

Movement paths use A\* on the 4-way grid with integer costs and a deterministic total order.

- **Heuristic.** `h(x, y) = |x - goalX| + |y - goalY|`, Manhattan distance. It is admissible and consistent for 4-way movement with integer step costs of at least 1.
- **Open set.** A lazy binary min-heap ordered by `(cost, y, x)` ascending, where `cost = g + h` is the A\* priority (`g` is the cost from the start, `h` the Manhattan estimate). On every strict `g` improvement, push a new entry `(cell, g, cost)`. At pop, discard the entry when `entry.g !== gScore[cell]`; skip the cell when it is already closed. Count only non-stale pops as expansions, so each cell expands at most once. The comparator never falls back to insertion order, object identity or `Array.prototype.sort` stability.
- **Neighbour order.** N, E, S, W. The heap comparator is the actual tie-break; the fixed neighbour order keeps intermediate state and tests reproducible.
- **Blocked cells.** Out of bounds, `collision[i] == 1`, or occupied by another combatant. The start cell is exempt from the occupancy check because the mover stands there.
- **Goal.** An out-of-bounds goal returns `unreachable`. If `start === goal` and the cell is in bounds, return a one-cell path with cost 0 before the blocked-cell and occupancy checks, because the mover already occupies the cell. Otherwise the goal must be free; a goal blocked by collision or occupied by another combatant returns `unreachable`.
- **Update rule.** A neighbour is updated only when `newG < gScore[cell]`. Equal `g` does not update, so the first parent wins; the heap order makes "first" deterministic. The goal is tested on a non-stale pop, not when pushed.
- **Result.** A path includes both the start and the goal cells; `totalCost` is the sum of the step costs, not `path.length - 1`. Failure is a typed `unreachable` result, never an empty path that a caller could confuse with "already there".
- **Bounds.** At most `width * height` non-stale expansions. The bound is defensive and cannot fire on a legal map; if it does, the result is `unreachable` and the implementation has a bug.
- **Step cost.** The pathfinder takes an integer `stepCost(cell) >= 1`, the cost to enter that cell; the start cell costs 0. The MVP always passes the constant 1. `combat-rules` will define whether Tackle/Lock adds cost or blocks a cell; the algorithm does not change either way, and until that spec lands callers pass 1.
- **Reachable set.** The movement-range overlay uses Dijkstra from the start with a budget of `mp`, a comparator of `(g, y, x)` ascending (the A\* comparator with `h = 0`), and the same blocked-cell predicate as A\*. Occupied cells other than the start are neither expanded nor returned. It returns every reachable free cell with `g <= mp`, including the start at `g = 0`, sorted by `(g, y, x)`.
- **No smoothing.** There is no string-pulling, no diagonal shortcut and no path post-processing. The path is the A\* path, cell by cell.

**Why A\*.** It is optimal with a consistent heuristic, expands fewer cells than BFS on open maps, and shares its heap implementation and `(priority, y, x)` tie-break with the range overlay. BFS would also be optimal on unit costs but needs a second implementation and gives no speed benefit at MVP map sizes; it is rejected as a duplicate.

### 2.6 D6: Supercover line of sight

Line of sight is the Supercover line from cell centre to cell centre, computed with integer arithmetic. The corner policy is an explicit parameter, not hardcoded.

Given `from = (x0, y0)`, `to = (x1, y1)` and a corner policy `strict` or `lenient`:

1. If either endpoint is out of bounds, the line is blocked. Otherwise, if `from` equals `to`, the line is visible.
2. Set `dx = x1 - x0`, `dy = y1 - y0`, `nx = |dx|`, `ny = |dy|`, `sx = sign(dx)`, `sy = sign(dy)`. Start at `from` with `ix = 0`, `iy = 0`.
3. While `ix < nx` or `iy < ny`, compute `decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx`.
   - If `decision < 0`, step in x: `x += sx`, `ix += 1`.
   - If `decision > 0`, step in y: `y += sy`, `iy += 1`.
   - If `decision === 0`, the line passes exactly through a grid corner. The two orthogonal cells that share that corner are `a = (x + sx, y)` and `b = (x, y + sy)`. The corner passes when `strict` and both are clear, or when `lenient` and at least one is clear. An out-of-bounds cell counts as blocked. If the corner passes, step diagonally: `x += sx`, `y += sy`, `ix += 1`, `iy += 1`; otherwise the line is blocked.
4. After each step, if the new cell is out of bounds, the line is blocked. If the new cell is the target, the line is visible and stops. If the new cell blocks sight, the line is blocked and stops.
5. If the loop ends, the line is visible.

- `decision === 0` implies `nx > 0` and `ny > 0`, so both `sx` and `sy` are non-zero in the corner branch.
- The origin cell is exempt from the sight test. A blocking cell before the target blocks the line. A blocking target is visible: the ray stops at it, so a wall can be seen but not seen through. `combat-rules` decides whether a wall cell is a valid spell target; the primitive only reports that the ray reaches it.
- **Corner policy.** `strict` requires both adjacent orthogonal cells to be clear; `lenient` requires at least one. The MVP passes `strict`, as recorded on SUF-21. `combat-rules` owns the policy, may switch to `lenient` through its delta, and must write the fixture for both. The strict policy blocks squeezing between two diagonally touching walls and also blocks a ray that passes a single wall corner; the lenient policy still blocks the two-wall squeeze but allows the single-corner shot. The primitive must accept the policy as an argument and must not hardcode either.
- **Symmetry.** `hasLineOfSight(a, b, policy)` must equal `hasLineOfSight(b, a, policy)` for every pair, including pairs where an endpoint blocks sight. Reversing the line visits the same cells, reaches the same corner pairs, and stops at the same first blocking non-target cell; the target is visible in both directions. Fixtures must assert this for every pair on a small map and for both policies.
- **Integer-only.** There is no floating point, no `Math.hypot`, no angle comparison and no sampling. The decision variable is an integer at every step.
- **Complexity.** The loop runs at most `nx + ny` times; with `c` corner steps it runs exactly `nx + ny - c` times. A line with `(nx, ny) = (2, 1)` takes three iterations, not `max(nx, ny) = 2`; the fixture must include that case.
- **Not Bresenham or Lerp.** Bresenham takes direct diagonal steps and can squeeze between diagonally touching walls; it is also asymmetric when endpoints are reversed. Lerp uses floating point and samples points, so it can skip cells the segment crosses. Both are rejected.
- The sight predicate reads the `los` layer, not `collision`; a low wall blocks movement but not sight. Spell `requiresLoS`, `castAxis` and range are owned by `combat-rules`; this ADR fixes only the visibility predicate.
- The debug overlay draws the visited cells in order. The kernel exposes that trace through `kernel-contract` (F1), so the view never recomputes LoS.

### 2.7 D7: Determinism

Every grid result is a pure function of the map, the endpoints or start cell, and the integer inputs. No hidden state, clock, random source or iteration order may affect it.

- **Integer-only.** Coordinates, costs, distances and LoS decisions are integers. The kernel retains no floating-point grid value. The only float operations are the view's picking division and the rule parser's one-time pixel-to-cell floor at the content boundary; both produce integers before any grid value is stored.
- **Dense storage.** Grids are dense arrays indexed `y * width + x`. There is no hash-map iteration whose order could leak into a result.
- **Total orders.** Every sort and priority queue has a total-order comparator. Ties break on coordinates, never on insertion order, object identity or engine sort stability. The A\* heap uses `(cost, y, x)`; exposed cell sets use `(y, x)` or `(cost, y, x)`.
- **No ambient state.** No `Math.random`, `Date.now`, timers or mutable module-level caches in grid code. ADR-000 §2.5 already lints `Math.random`, `Date.now`, `new Date` and `Date()` in kernel source.
- **Fixtures are ordered.** Paths, reachable sets and LoS traces are compared as ordered arrays. Changing an order is a contract change, not a test detail.
- **Repeatability.** Running the same query twice in one process, or in two processes, returns identical output.
- **Serialization.** Grid state serializes row-major. The map's static arrays are content, not save state; ADR-003 owns the save envelope.
- **No key-order dependence.** The kernel never derives a cell order from `Object.keys`, `JSON.stringify` key order or `Set` insertion order.

## 3. Alternatives considered

- **Diamond isometric as the MVP projection.** The strongest alternative and the one the DOFUS look suggests. Deferred, not rejected: it needs painter's-algorithm depth sorting, isometric art production and a more complex picking inverse before the combat loop is validated. The projection module keeps it a view-only change (§2.2).
- **Staggered isometric.** Fills a 16:9 viewport edge to edge, but its neighbour offsets are asymmetric and raw staggered indices leak into rules unless every algorithm maps back to a rotated square grid. It adds complexity with no rule benefit over diamond isometric. Rejected.
- **Hexagonal grid.** Uniform distance across six neighbours is elegant, but it breaks 4-way DOFUS movement, axis-aligned AoE, straight-line and perpendicular spell shapes, rectangular rooms and the Tackle/Lock adjacency rules. Rejected.
- **LDtk instead of Tiled.** Better orthogonal authoring (IntGrid autotiling, world layout), but no isometric support, so it closes the deferred projection. Rejected for the lower-regret tool.
- **A custom map editor.** Full control over the layer contract, at the cost of building and maintaining an editor. Rejected for a solo developer.
- **8-way movement with diagonals.** Adds corner-cutting rules, a 1 versus √2 cost question and diagonal Tackle/Lock semantics. DOFUS-style combat is 4-way. Rejected.
- **Bresenham or Lerp line of sight.** Both have the corner-squeeze defect; Bresenham is asymmetric and Lerp is floating-point. Rejected in favour of Supercover.
- **A lenient corner policy as the MVP default.** Kept as a supported policy rather than rejected: it allows a shot past a single wall corner but still blocks the two-wall squeeze. The MVP defaults to strict; `combat-rules` owns the choice (§2.6).
- **BFS-only pathfinding.** Optimal on unit costs, but needs a second implementation beside the range overlay and expands more cells on open maps. A\* is chosen.
- **Floating-point or continuous grid positions.** Breaks determinism, save/load and the kernel's integer-only rule, and makes LoS and picking engine-dependent. Rejected.
- **A single collision layer used for both movement and sight.** Simpler, but cannot express low walls, pits or smoke. Rejected for the two-layer contract.

## 4. Consequences

**Positive**

- Kernel grid rules are integer-only and testable headlessly, with no DOM, renderer or React dependency.
- Map tooling is locked to a tool that supports the deferred projection, so the isometric option stays open without a migration.
- One rules parser, one visual reader and one layer contract mean the view and the kernel cannot drift on collision, sight or spawn data, and pixel data stays out of kernel types.
- Deterministic paths, reachable sets and LoS traces make fixtures, replays and the debug overlay stable.
- ADR-001's projection module has a concrete orthogonal transform and depth key to implement.
- The map contract is explicit enough that a mapper can author a valid map before the parser exists.

**Negative / known gaps**

- The MVP looks flat, not DOFUS-like. Isometric art, if it happens, is a second visual pass.
- Tiled's autotiling is weaker than LDtk's; collision and LoS are painted by hand or with terrains.
- The MVP's strict corner policy makes corners strong cover and blocks some diagonal shots. `combat-rules` can switch to lenient through its delta.
- A\* and the lazy binary heap are more code than BFS. The range overlay and larger maps justify it.
- Maps use the `.json` extension rather than the `.tmj` alias, so the mapper must choose it on export. This keeps the existing `content/**/*.json` permission valid.
- The Tiled rule parser and visual reader are hand-written and must track Tiled's schema. The fixture map is the canary.
- No terrain movement costs, no height-based LoS and no diagonal movement in the MVP. Each is a spec change, not a parser tweak.
- The importer spike has not run, so picking and depth order are unverified (ADR-001 R1 and R2).
- No grid code, no `content/` directory, no Tiled parser and no view visual reader exist yet; §5 lists the work.
- The PRD still says the geometry is TBD (§5, F7).
- The roster assigns ADR-002 to view-developer as proposer and simulation-architect as decider based on measurements. This ADR overrides that process for the reasons in §1, recorded in comment `10019` on SUF-21, as ADR-001 did for the renderer.

**Reversal cost**

- **D1 grid geometry.** Reversing to hexagonal or 8-way movement changes pathfinding, LoS, Tackle/Lock adjacency, spell masks and every map. It is a kernel-wide change, not a config switch.
- **D2 projection.** Reversing to diamond isometric changes the view's projection module and the tile art only. It is the cheapest reversal, which is why the MVP takes the orthogonal path first.
- **D3 map tooling.** Reversing to LDtk means re-authoring every map and losing the isometric path. It is expensive and closes a door this ADR keeps open.
- **D4 layer contract.** Renaming or adding combat layers is a parser change plus a content migration. It is moderate. F8 adds an extra overworld layer, not a change to the six combat layers.
- **D5 pathfinding.** Replacing A\* with BFS changes which equal-cost path wins, so every path fixture changes. The algorithm swap is small; the contract churn is not.
- **D6 LoS.** Switching the corner policy is a small code change but a large gameplay change; it needs a `combat-rules` decision and new fixtures, not a silent tweak.
- **D7 determinism.** Reversing it would break saves, replays and fixtures. It is not a candidate for reversal.

## 5. Follow-up tasks

Each task is one small PR. None is implemented by this ADR, which edits only `docs/adr/ADR-002-grid-projection.md`. F1 comes first because OpenSpec artifacts are the source of truth; F2 to F4 implement it; F5 can run in parallel; F6 validates the layer contract and the projection. All new target paths named below are not written yet; they are the deliverables of those tasks.

1. **F1, grid spec delta and fixtures (simulation-architect, with combat-rules-designer for LoS).** A future OpenSpec change adds the grid model, `MapRules`, the content registry, the map-load and movement commands, and the LoS visited-cell trace to `kernel-contract`, and the LoS requirement to `combat-rules`. Fixtures: `fixtures/grid/pathfinding.json`, `fixtures/grid/reachable.json`, `fixtures/grid/tiled-contract.json`, `fixtures/grid/registry.json`, plus `fixtures/combat/supercover-corner.json`, owned by combat-rules-designer. The Tiled fixture covers malformed maps, the cross-layer spawn duplicate, a combat map with a missing spawn layer, an overworld map without spawn layers, and a map with a missing or unknown `mapClass`; the registry fixture covers duplicate ids, dangling targets, out-of-bounds entries, blocked entries and a multi-error input across multiple maps. The LoS fixture covers both corner policies, the `(2, 1)` iteration case, wall endpoints and symmetry. No code until the delta is approved.
2. **F2, grid types, A\* and reachable set (kernel-developer).** `packages/kernel/src/grid/` with `Cell`, `GridBounds`, the fixed neighbour order, `aStar` and `reachable`. Tests come from F1's fixtures and assert exact ordered paths and sets, including stale-entry handling.
3. **F3, Supercover LoS (kernel-developer).** `packages/kernel/src/grid/los.ts`, integer-only, with the corner policy as an argument and a symmetry test over every pair on a small fixture map. Tests come from `fixtures/combat/supercover-corner.json`.
4. **F4, Tiled rule parser, content registry and layer validation (kernel-developer).** `packages/kernel/src/map/tiled.ts`, a pure function from parsed JSON to `MapRules` only, plus the pure registry from `MapRules[]` to `MapRegistry` or a typed error. It rejects every parser and registry malformed case in §2.4; the one-sided spawn rejection belongs to the encounter setup (F8). It is tested against `fixtures/grid/tiled-contract.json` and `fixtures/grid/registry.json`.
5. **F5, orthogonal projection module and visual reader (view-developer, joint with ADR-001 F3).** `packages/view/src/projection.ts` with `gridToScreen`, `screenToGrid` and `depthKey`, plus `packages/view/src/map/visuals.ts` with the pure `MapVisuals` reader. Tests cover `mapId`, `width` and `height`, `depthKey` for every cell, every cell centre, a point 1 px inside each cell edge, "no cell" outside the map, raw gids with flip flags, and the projection module's rejection of a rectangular map (`tileWidth !== tileHeight`).
6. **F6, importer spike (view-developer, ADR-001 F1).** Export a 5-tile map with `mapClass: "combat"` and the six layers to a spike fixture under `docs/spikes/` (the view-developer owns that path; production maps under `content/maps/` are F9's), parse it with F4, draw it through F5, and pick every cell. Record the Tiled contract results and ADR-001 R1/R2 in `docs/spikes/importer.md`, with the machine, browser and build command.
7. **F7, PRD updates (owner open, §7).** `docs/prd/scope-mvp.md` §4 item 3 and its Edge Cases open-question list, and `docs/prd/sufob-mvp.md`'s tech-stack row and FR-11 line, change from "TBD" to the D1 to D3 decision.
8. **F8, overworld map rules and mob-group layer (world-progression-designer).** The `world-and-encounters` delta adds the overworld `mob-groups` object layer rules and the `mapClass: "overworld"` contract, its properties, spawn selection and respawn behaviour, records the `entryTile` → `entryX`/`entryY` rename from §2.4, owns exit trigger timing, and adds the one-sided spawn fixtures under `fixtures/world/`. ADR-002's six layers are the combat map contract.
9. **F9, production maps (world-progression-designer).** Create the first combat map and the overworld maps under `content/maps/`, with `mapClass` set and the required layer set for each class; validate them with F4's registry.
10. **F10, roster status update (spec-driven-dev).** Update `.opencode/agents/view-developer.md` (lines 51-54) and `.opencode/agents/view-planner.md` (line 70) to show that ADR-002 is accepted, orthogonal is the MVP projection, and diamond is deferred. The decision and process override are recorded in comment `10019` on SUF-21.

## 6. Verification

- This change is docs-only. `pnpm format:check` must pass on this file. The acceptance gate requires `pnpm verify` to exit 0 twice consecutively on the branch, and both runs must be pasted in the PR body.
- adversarial-reviewer reviews this ADR. The status moves from Proposed to Accepted only after its findings are fixed or explicitly accepted by the user.
- The acceptance commit flips this header to Accepted, changes the ADR-000 and ADR-001 Related lines to `ADR-002 grid projection (accepted, square orthogonal)`, and updates the live stale references: ADR-000 §1 line 12, ADR-001 §1 line 18, and ADR-001 §4 line 109. The view-developer and view-planner roster updates are F10.
- F1's fixtures are the acceptance tests for F2 to F4: exact ordered paths, reachable sets and LoS traces, both corner policies, wall endpoints, the `(2, 1)` case, the malformed-map cases, and the registry error cases.
- F5's picking tests must pass for every cell centre and every 1 px-inside edge point before F6 runs.
- F6 records ADR-001 R1 and R2 as pass or fail in `docs/spikes/importer.md`. A failure sends this ADR back to simulation-architect before the view slices continue.
- After F2 to F4, `pnpm lint`'s exact-path `no-restricted-imports` rule catches a literal renderer import, and `pnpm typecheck`'s DOM-free kernel config catches a DOM global. Neither catches a dynamic import or a subpath alias; `pnpm check:boundaries` proves only its three probes: the temporary DOM typecheck, the `Math.random` lint probe, and fixture-spec resolution. The kernel/view type split, not those checks, keeps `MapVisuals` out of the kernel.

## 7. Open questions

- **PRD edits.** No agent in the roster owns `docs/prd/**` (F7). spec-driven-dev must name an owner or widen a permission.
- **Art direction and tile size.** The projection module takes `tileSize` as a parameter; 64 is the initial default. The final tile size and whether the MVP ships any isometric art are product decisions, not rule decisions.
- **Parser home.** The kernel rule parser returns `MapRules` only; the view's visual reader returns `MapVisuals`. If a second non-kernel consumer needs the rule parser, moving it to `@sufob/content` is a mechanical change; no rule depends on the package boundary.
- **Tackle/Lock integration.** `combat-rules` must decide whether a tackle zone adds integer step cost or blocks the cell. ADR-002 fixes only the integer `stepCost` hook and the deterministic algorithm.
- **Mob-group layer.** The `mob-groups` object layer and its property set are owned by `world-and-encounters` (F8); ADR-002 fixes only the six combat layers.
- **Isometric timing.** If the MVP's visual identity requires the diamond look, it must be scheduled before content lock or accepted as post-MVP. The kernel grid does not change either way.
- **Map size cap.** 256 × 256 is a judgment call. Raising it is a spec and parser change; no MVP map is expected to approach it.
