# ADR-002: Grid Projection and Map Contract

- **Status:** Proposed
- **Date:** 2026-12-04
- **Owner:** simulation-architect
- **Jira:** SUF-21
- **Supersedes:** none
- **Related:** ADR-000 tooling bootstrap (boundary rules, §2.4 and §2.5), ADR-001 renderer (accepted, PixiJS v8), ADR-003 persistence and desktop packaging (open), `docs/prd/scope-mvp.md` §4 item 3, `docs/spikes/importer.md` (not written yet)

## 1. Context

The PRD leaves combat grid geometry undecided. `docs/prd/scope-mvp.md` §4 item 3 lists square orthogonal, diamond isometric and hexagonal as candidates, and says the choice must land before map and art tooling are committed. `docs/prd/sufob-mvp.md` repeats the open item in its tech-stack table and in FR-11 ("Grid geometry ... is TBD during technical discovery"). Four things depend on the answer: map tooling, pathfinding, line of sight, and the view's projection module.

ADR-001 §2.3 already fixes the view side: a pure `projection` module in `packages/view` owns `gridToScreen`, `screenToGrid` and `depthKey`, with orthogonal and diamond isometric transforms specified. ADR-001 deliberately leaves the choice between them to this ADR and states that switching projection changes that module and the tile art, not the renderer. This ADR closes that gap and the three that follow it: map authoring, the Tiled layer contract, and the deterministic grid algorithms the kernel will implement.

No kernel grid code exists yet. `packages/kernel` contains character creation and integer floor division only, and `openspec/specs/` contains the `character-creation` and `kernel-contract` capabilities. This ADR is docs-only: it creates no package, no spec delta and no fixture. The first implementation change is F1 in §5.

**This decision is not backed by measurements.** The agent roster assigns ADR-002 to view-developer as proposer and simulation-architect as decider, "based on measured data" from the importer spike. That spike has not run, and ADR-001 §1 already records that no SUFOB measurement of picking, depth order, bundle size or frame time exists. This ADR is therefore decided on structural grounds: the kernel needs an integer grid before combat work can start, and the projection is the reversible part. By user decision on SUF-21 on 2026-12-04, the grid is fixed now so the kernel and map work can proceed; the spike later validates the choice (§5, F6) instead of making it.

**What "decided" means here.** Every coordinate convention, neighbour order, movement cost, tie-break, layer name, object class and corner rule below is normative. Where a rule belongs to another capability, this ADR names the owning spec and the constraint that spec must preserve, rather than leaving the interface open. Combat math (Tackle/Lock, damage, spell shapes), the encounter lifecycle, the save envelope and the renderer are out of scope; they are owned by `combat-rules`, `world-and-encounters`, ADR-003 and ADR-001 respectively.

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
- `width`, `height` and `width * height` are positive safe integers. The 256 × 256 cap is generous for screen-based combat maps and keeps the dense arrays and save payloads small; raising it is a spec change, not a code change.
- The grid is a rule structure, not a display structure. No pixels, floating-point positions, diamond indices or staggered indices appear in kernel types or commands.
- One combatant per cell is a kernel invariant. ADR-001 §2.3 depends on it for `zIndex = depthKey(x, y) * 2 + layerOrder`; a second entity on a cell would need a third layer slot.
- "Adjacent" means orthogonally adjacent everywhere a movement or Tackle/Lock rule uses it. Spell area masks may contain diagonal offsets because they are defined as cell offsets in `combat-rules`; that does not create diagonal movement.

### 2.2 D2: MVP projection

The MVP renders the grid top-down orthogonal. Projection never changes the kernel grid.

- `gridToScreen(x, y) = (originX + x * tileSize, originY + y * tileSize)`.
- `screenToGrid(px, py) = (floor((px - originX) / tileSize), floor((py - originY) / tileSize))`, or "no cell" when the result is outside the map.
- `tileSize` is a positive integer view constant, initially 64, and equals the map's `tilewidth` so drawing and picking use the same unit. The MVP requires square tiles (`tileWidth === tileHeight`); rectangular tiles are a projection-module change, not a kernel change.
- `depthKey(x, y) = y * width + x`. Draw order is row-major, and `zIndex = depthKey * 2 + layerOrder` follows ADR-001 §2.3 with `layerOrder` 0 for ground and 1 for entities.
- The picking division is the only place a float may appear. The result is floored to an integer cell before it becomes a Command, so the kernel never receives a fractional coordinate.
- Diamond 2:1 isometric is the deferred alternative, not a rejected one. ADR-001 §2.3 already specifies its transform (`x + y` rows) and depth key. Switching is a `projection` module change plus tile art, with no kernel change; it is a view-only PR that must pass picking tests for both projections.

**Why orthogonal for the MVP.** It removes depth sorting from the first playable build, makes picking a scale and offset, needs no isometric art before the combat loop is fun, and is Tiled's best-supported projection. The cost is visual: the MVP does not look like DOFUS. That cost is accepted because the DOFUS look is an art-direction goal, not a rule requirement, and the projection module keeps it reversible.

### 2.3 D3: Map tooling

Maps are authored in Tiled and exported as JSON.

- **Format.** Tiled JSON map, extension `.json`, under `content/maps/`, for example `content/maps/arena-01.json`. The `.tmj` alias is not used, so the existing `content/**/*.json` permission covers map files without a roster change.
- **Required map fields.** `"type": "map"`, `"orientation": "orthogonal"`, `"infinite": false`, positive integer `width`, `height`, `tilewidth`, `tileheight`, and `tilewidth === tileheight`.
- **Tile layer data.** A JSON array of integers, which is Tiled's default CSV tile-layer format for JSON maps. `encoding` must be absent or `"csv"`; `base64` and any `compression` value are rejected, so the parser needs no decoder and stays dependency-free.
- **Version.** Every map records `tiledversion`. The loader accepts the schema Tiled 1.11 and later writes and rejects unknown `orientation`, `infinite` or layer `type` values. It does not accept older schemas silently.
- **Tilesets.** Embedded or external, resolved by the view. The rules parser does not read tileset contents; it only needs the layer `data`.
- **Ownership.** Map files are content, not code. `world-progression-designer` owns `content/**/*.json`.

**Why Tiled.** It supports orthogonal, diamond isometric, staggered isometric and hexagonal maps in one tool, so the deferred projection does not force a tool migration. It has object layers with typed properties, writes diffable JSON, is free and open source, and adds no runtime dependency. **LDtk is rejected** even though its IntGrid autotiling and world layout are better than Tiled's: LDtk deliberately omits isometric grids, so choosing it now would turn the deferred diamond option into a tooling migration. The cost is weaker autotiling; collision and LoS are painted by hand or with Tiled terrains. A custom editor is rejected because a solo developer has no time to build and maintain one.

### 2.4 D4: Tiled layer contract

A map has exactly four required top-level layers, matched by exact name and case. A missing layer, a duplicate name, a wrong layer type or a wrong `data` length is a load error, not an empty default. Extra layers are ignored by the rules parser and may be used by the view.

| Layer       | Tiled type    | Rule                                                                               |
| ----------- | ------------- | ---------------------------------------------------------------------------------- |
| `ground`    | `tilelayer`   | Visual only. The kernel never reads it.                                            |
| `collision` | `tilelayer`   | A non-empty tile (`gid & 0x1FFFFFFF != 0`) blocks movement. Empty is passable.     |
| `los`       | `tilelayer`   | A non-empty tile blocks line of sight. Empty is transparent.                       |
| `objects`   | `objectgroup` | Point objects. May be empty. Unknown object classes are a load error, not ignored. |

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

**Object classes on the `objects` layer.** Tiled 1.10 and later write the class as `type`; Tiled 1.9 wrote `class`. The loader accepts `class` as a legacy alias only when `type` is absent, and rejects a map where both are present and differ.

| Class          | Required properties                                         | Cell meaning                          |
| -------------- | ----------------------------------------------------------- | ------------------------------------- |
| `portal`       | `targetMapId` (string slug), `entryX` (int), `entryY` (int) | The cell that triggers the transition |
| `team-a-spawn` | none                                                        | A player-side combat placement cell   |
| `team-b-spawn` | none                                                        | An enemy-side combat placement cell   |
| `mob-group`    | `groupId` (string); the rest is F8                          | The group's overworld anchor cell     |

- A map used for combat must provide at least one `team-a-spawn` and one `team-b-spawn`. The encounter setup fails with a typed error if either side is missing; the parser accepts zero or more of each.
- Multiple placement cells are allowed. Selecting among them is owned by `world-and-encounters` and must be deterministic: sort candidates by `(y, x)` before choosing.
- Portals are one-way. A two-way transition is two portal objects, one on each map. Trigger timing (on enter, on interact) is owned by `world-and-encounters`; this ADR fixes only the trigger cell and the target.
- `targetMapId` uses the same slug pattern as `mapId`. `entryX` and `entryY` are non-negative integers; the content registry checks them against the target map's bounds once every map is loaded, because the parser sees one map at a time.
- `mapId` is a required map-level custom property, not the file name. It must match `^[a-z0-9]+(-[a-z0-9]+)*$` and be unique across loaded content, so renaming a file cannot break a save that references the map.

**Coordinate conversion.** Tile layers are row-major: `data[y * width + x]`. A point object's `x` and `y` are pixel coordinates stored as doubles; `cellX = floor(x / tilewidth)` and `cellY = floor(y / tileheight)`. The floor happens at the content boundary, so no float enters `MapRules`. An object is a point only when `point === true` and its `width` and `height` are 0; other objects on the `objects` layer are a load error. An object whose cell is outside the map is a load error.

**Property validation.** Object properties are Tiled's `[{ name, type, value }]` array. `int` properties must satisfy `Number.isInteger`; JSON `1` and `1.0` parse to the same number, so the parser cannot distinguish them and accepts both. `string` properties must be strings. Missing or wrong-typed required properties are load errors; extra properties are allowed so the owning spec can add fields without changing the parser.

**Flip flags.** Tiled stores flip flags in the high bits of a gid. The parser masks every gid with `0x1FFFFFFF` before testing emptiness, so a flipped tile still blocks. The flags themselves are irrelevant to the rules layers.

**Parsed shape.** The parser returns two values, so visual data never enters kernel state:

- `MapRules`: `mapId`, `width`, `height`, `collision` (`Uint8Array`, 1 = blocks movement), `blocksLoS` (`Uint8Array`, 1 = blocks sight), `portals`, `teamASpawns`, `teamBSpawns`, `mobGroupAnchors` (cell, `groupId`, and the remaining Tiled properties passed through for `world-and-encounters` to validate).
- `MapVisuals`: `tileWidth`, `tileHeight`, the `ground` gids, the tileset references and any extra tile layers in map order. The kernel never reads this value.

The parser is a pure function from an already-parsed JSON value to these two values. It performs no file or network I/O, so tests and the view can call it directly. It lives in the kernel package because collision, LoS, portals and spawns are rules; if a second non-kernel consumer ever needs it, moving it to a `@sufob/content` package is a mechanical change, not a rule change.

### 2.5 D5: Pathfinding

Movement paths use A\* on the 4-way grid with integer costs and a deterministic total order.

- **Heuristic.** `h(x, y) = |x - goalX| + |y - goalY|`, Manhattan distance. It is admissible and consistent for 4-way movement with integer step costs of at least 1.
- **Open set.** A binary min-heap ordered by `(f, y, x)` ascending, where `f = g + h`. The comparator never falls back to insertion order, object identity or `Array.prototype.sort` stability. Because a cell's `h` is fixed, equal `f` for the same cell implies equal `g`, so `(f, y, x)` is a total order over distinct states.
- **Neighbour order.** N, E, S, W. The heap comparator is the actual tie-break; the fixed neighbour order keeps intermediate state and tests reproducible.
- **Blocked cells.** Out of bounds, `collision[i] == 1`, or occupied by another combatant. The start cell is exempt from the occupancy check because the mover stands there.
- **Goal.** Must be in bounds and free. A blocked goal, or a goal occupied by another combatant, returns `unreachable`. If `start === goal`, the result is a one-cell path with cost 0 even though the mover occupies that cell.
- **Update rule.** A neighbour is updated only when `newG < gScore[cell]`. Equal `g` does not update, so the first parent wins; the heap order makes "first" deterministic. The goal is tested when popped, not when pushed.
- **Result.** A path includes both the start and the goal cells; `totalCost` is the sum of the step costs, not `path.length - 1`. Failure is a typed `unreachable` result, never an empty path that a caller could confuse with "already there".
- **Bounds.** At most `width * height` cells are expanded. If that bound is exceeded, the result is `unreachable`; the bound is defensive and should never trigger.
- **Step cost.** The pathfinder takes an integer `stepCost(cell) >= 1`, the cost to enter that cell; the start cell costs 0. The MVP always passes the constant 1. `combat-rules` will define whether Tackle/Lock adds cost or blocks a cell; the algorithm does not change either way, and until that spec lands callers pass 1.
- **Reachable set.** The movement-range overlay uses Dijkstra from the start with a budget of `mp`, the same comparator and the same neighbour order. It returns every free cell with `cost <= mp`, including the start at cost 0, sorted by `(cost, y, x)`. Occupied cells are excluded except the start.
- **No smoothing.** There is no string-pulling, no diagonal shortcut and no path post-processing. The path is the A\* path, cell by cell.

**Why A\*.** It is optimal with a consistent heuristic, expands fewer cells than BFS on open maps, and shares its heap and comparator with the range overlay. BFS would also be optimal on unit costs but needs a second implementation and gives no speed benefit at MVP map sizes; it is rejected as a duplicate.

### 2.6 D6: Supercover line of sight

Line of sight is the Supercover line from cell centre to cell centre, computed with integer arithmetic and a strict corner rule.

Given `from = (x0, y0)` and `to = (x1, y1)`:

1. If `from` equals `to`, the line is visible. If either endpoint is out of bounds, it is blocked.
2. Set `dx = x1 - x0`, `dy = y1 - y0`, `nx = |dx|`, `ny = |dy|`, `sx = sign(dx)`, `sy = sign(dy)`. Start at `from` with `ix = 0`, `iy = 0`.
3. While `ix < nx` or `iy < ny`, compute `decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx`.
   - If `decision < 0`, step in x: `x += sx`, `ix += 1`.
   - If `decision > 0`, step in y: `y += sy`, `iy += 1`.
   - If `decision === 0`, the line passes exactly through a grid corner. The two orthogonal cells that share that corner are `a = (x + sx, y)` and `b = (x, y + sy)`. If either is out of bounds or blocks sight, the line is blocked. Otherwise step diagonally: `x += sx`, `y += sy`, `ix += 1`, `iy += 1`.
4. After each step, if the new cell is out of bounds or blocks sight, the line is blocked.
5. If the loop ends, the line is visible.

- `decision === 0` implies `nx > 0` and `ny > 0`, so both `sx` and `sy` are non-zero in the corner branch.
- The origin cell is exempt from the sight test. Every other visited cell, including the target, must be transparent. A wall cell is therefore not visible from outside.
- **Strict corner rule.** Both adjacent orthogonal cells must be clear. This blocks squeezing between two diagonally touching walls and also blocks a ray that passes a single wall corner. The lenient rule (at least one adjacent cell clear) is rejected because it reintroduces the squeeze defect. The cost is that corners are strong cover and some diagonal shots are blocked; that is accepted for predictable cover.
- **Symmetry.** `hasLineOfSight(a, b)` must equal `hasLineOfSight(b, a)`. Reversing the line reaches the same corner from the other side and checks the same pair of adjacent cells, so the strict rule is symmetric. Fixtures must assert this for every pair.
- **Integer-only.** There is no floating point, no `Math.hypot`, no angle comparison and no sampling. The decision variable is an integer at every step.
- **Complexity.** The loop runs `max(nx, ny)` times.
- **Not Bresenham or Lerp.** Bresenham takes direct diagonal steps and can squeeze between diagonally touching walls; it is also asymmetric when endpoints are reversed. Lerp uses floating point and samples points, so it can skip cells the segment crosses. Both are rejected.
- The sight predicate reads the `los` layer, not `collision`; a low wall blocks movement but not sight. Spell `requiresLoS`, `castAxis` and range are owned by `combat-rules`; this ADR fixes only the visibility predicate.
- The debug overlay draws the visited cells in order. The kernel exposes that trace through `kernel-contract` (F1), so the view never recomputes LoS.

### 2.7 D7: Determinism

Every grid result is a pure function of the map, the endpoints or start cell, and the integer inputs. No hidden state, clock, random source or iteration order may affect it.

- **Integer-only.** Coordinates, costs, distances and LoS decisions are integers. The kernel contains no floating-point grid math. The only floats are the view's picking division and the Tiled parser's pixel-to-cell division; both are floored before any integer grid value is produced.
- **Dense storage.** Grids are dense arrays indexed `y * width + x`. There is no hash-map iteration whose order could leak into a result.
- **Total orders.** Every sort and priority queue has a total-order comparator. Ties break on coordinates, never on insertion order, object identity or engine sort stability. The A\* heap uses `(f, y, x)`; exposed cell sets use `(y, x)` or `(cost, y, x)`.
- **No ambient state.** No `Math.random`, `Date.now`, timers or mutable module-level caches in grid code. ADR-000 §2.8 already lints the first two in kernel source.
- **Fixtures are ordered.** Paths, reachable sets and LoS traces are compared as ordered arrays. Changing an order is a contract change, not a test detail.
- **Repeatability.** Running the same query twice in one process, or in two processes, returns identical output.
- **Serialization.** Grid state serializes row-major. The map's static arrays are content, not save state; ADR-003 owns the save envelope.
- **No key-order dependence.** The kernel never derives a cell order from `Object.keys`, `JSON.stringify` key order or `Set` insertion order.

## 3. Alternatives considered

- **Diamond isometric as the MVP projection.** The strongest alternative and the one the DOFUS look suggests. Deferred, not rejected: it needs painter's-algorithm depth sorting, isometric art production and a more complex picking inverse before the combat loop is validated. The projection module keeps it a view-only change (§2.2).
- **Staggered isometric.** Fills a 16:9 viewport edge to edge, but its neighbour offsets are asymmetric and raw staggered indices leak into rules unless every algorithm maps back to a rotated square grid. It adds complexity with no rule benefit over diamond isometric. Rejected.
- **Hexagonal grid.** Uniform distance across six neighbours is elegant, but it breaks 4-way DOFUS movement, straight-line and perpendicular spell shapes, rectangular rooms and the Tackle/Lock adjacency rules. Rejected.
- **LDtk instead of Tiled.** Better orthogonal authoring (IntGrid autotiling, world layout), but no isometric support, so it closes the deferred projection. Rejected for the lower-regret tool.
- **A custom map editor.** Full control over the layer contract, at the cost of building and maintaining an editor. Rejected for a solo developer.
- **8-way movement with diagonals.** Adds corner-cutting rules, a 1 versus √2 cost question and diagonal Tackle/Lock semantics. DOFUS-style combat is 4-way. Rejected.
- **Bresenham or Lerp line of sight.** Both have the corner-squeeze defect; Bresenham is asymmetric and Lerp is floating-point. Rejected in favour of Supercover with the strict corner rule.
- **BFS-only pathfinding.** Optimal on unit costs, but needs a second implementation beside the range overlay and expands more cells on open maps. A\* is chosen.
- **Floating-point or continuous grid positions.** Breaks determinism, save/load and the kernel's integer-only rule, and makes LoS and picking engine-dependent. Rejected.
- **A single collision layer used for both movement and sight.** Simpler, but cannot express low walls, pits or smoke. Rejected for the two-layer contract.

## 4. Consequences

**Positive**

- Kernel grid rules are integer-only and testable headlessly, with no DOM, renderer or React dependency.
- Map tooling is locked to a tool that supports the deferred projection, so the isometric option stays open without a migration.
- One parser, one layer contract and one LoS predicate mean the view and the kernel cannot drift on collision, sight or spawn data.
- Deterministic paths, reachable sets and LoS traces make fixtures, replays and the debug overlay stable.
- ADR-001's projection module has a concrete orthogonal transform and depth key to implement.
- The map contract is explicit enough that a mapper can author a valid map before the parser exists.

**Negative / known gaps**

- The MVP looks flat, not DOFUS-like. Isometric art, if it happens, is a second visual pass.
- Tiled's autotiling is weaker than LDtk's; collision and LoS are painted by hand or with terrains.
- The strict corner rule makes corners strong cover and blocks some diagonal shots. That is a deliberate trade-off, not an oversight.
- A\* and the binary heap are more code than BFS. The range overlay and larger maps justify it.
- Maps use the `.json` extension rather than the `.tmj` alias, so the mapper must choose it on export. This keeps the existing `content/**/*.json` permission valid.
- The Tiled parser is hand-written and must track Tiled's schema. The fixture map is the canary.
- No terrain movement costs, no height-based LoS and no diagonal movement in the MVP. Each is a spec change, not a parser tweak.
- The importer spike has not run, so picking and depth order are unverified (ADR-001 R1 and R2).
- No grid code, no `content/` directory and no Tiled parser exist yet; §5 lists the work.
- The PRD still says the geometry is TBD (§5, F7).
- The roster assigns ADR-002 to view-developer as proposer and simulation-architect as decider based on measurements. This ADR overrides that process for the reasons in §1, as ADR-001 did for the renderer.

## 5. Follow-up tasks

Each task is one small PR. None is implemented by this ADR, which edits only `docs/adr/ADR-002-grid-projection.md`. F1 comes first because OpenSpec artifacts are the source of truth; F2 to F4 implement it; F5 can run in parallel; F6 validates the layer contract and the projection.

1. **F1, grid spec delta and fixtures (simulation-architect, with combat-rules-designer for LoS).** A future OpenSpec change adds the grid model, `MapRules`, the map-load and movement commands to `kernel-contract`, and the LoS requirement to `combat-rules`. Fixtures: `fixtures/grid/pathfinding.json`, `fixtures/grid/reachable.json`, `fixtures/grid/tiled-contract.json`, plus `fixtures/combat/supercover-corner.json`, owned by combat-rules-designer. No code until the delta is approved.
2. **F2, grid types, A\* and reachable set (kernel-developer).** `packages/kernel/src/grid/` with `Cell`, `GridBounds`, the fixed neighbour order, `aStar` and `reachable`. Tests come from F1's fixtures and assert exact ordered paths and sets.
3. **F3, Supercover LoS (kernel-developer).** `packages/kernel/src/grid/los.ts`, integer-only, with the strict corner rule and a symmetry test over every pair on a small fixture map. Tests come from `fixtures/combat/supercover-corner.json`.
4. **F4, Tiled parser and layer validation (kernel-developer).** `packages/kernel/src/map/tiled.ts`, a pure function from parsed JSON to `MapRules` and `MapVisuals`. It rejects every malformed case in §2.4 and is tested against `fixtures/grid/tiled-contract.json`.
5. **F5, orthogonal projection module (view-developer, joint with ADR-001 F3).** `packages/view/src/projection.ts` with `gridToScreen`, `screenToGrid` and `depthKey`. Tests cover every cell centre and a point 1 px inside each cell edge, and assert "no cell" outside the map.
6. **F6, importer spike (view-developer, ADR-001 F1).** Export a 5-tile map with the four layers, parse it with F4, draw it through F5, and pick every cell. Record the Tiled contract results and ADR-001 R1/R2 in `docs/spikes/importer.md`, with the machine, browser and build command.
7. **F7, PRD updates (owner open, §7).** `docs/prd/scope-mvp.md` §4 item 3 and its Edge Cases open-question list, and `docs/prd/sufob-mvp.md`'s tech-stack row and FR-11 line, change from "TBD" to the D1 to D3 decision.
8. **F8, mob-group schema (world-progression-designer).** The `world-and-encounters` delta defines the `mob-group` properties, spawn selection and respawn behaviour. ADR-002 fixes only the object class and the anchor cell.

## 6. Verification

- This change is docs-only. `pnpm format:check` passes on this file, and `pnpm verify` exits 0 on the branch.
- adversarial-reviewer reviews this ADR. The status moves from Proposed to Accepted only after its findings are fixed or explicitly accepted by the user.
- F1's fixtures are the acceptance tests for F2 to F4: exact ordered paths, reachable sets and LoS traces, plus the malformed-map cases.
- F5's picking tests must pass for every cell centre and every 1 px-inside edge point before F6 runs.
- F6 records ADR-001 R1 and R2 as pass or fail in `docs/spikes/importer.md`. A failure sends this ADR back to simulation-architect before the view slices continue.
- After F2 to F4, `pnpm check:boundaries` still proves that no DOM or renderer import reached the kernel, and `pnpm test` covers every fixture.

## 7. Open questions

- **PRD edits.** No agent in the roster owns `docs/prd/**` (F7). spec-driven-dev must name an owner or widen a permission.
- **Art direction and tile size.** The projection module takes `tileSize` as a parameter; 64 is the initial default. The final tile size and whether the MVP ships any isometric art are product decisions, not rule decisions.
- **Parser home.** The Tiled parser lives in the kernel for now. If a second non-kernel consumer appears, moving it to `@sufob/content` is a mechanical change; no rule depends on the package boundary.
- **Tackle/Lock integration.** `combat-rules` must decide whether a tackle zone adds integer step cost or blocks the cell. ADR-002 fixes only the integer `stepCost` hook and the deterministic algorithm.
- **Mob-group schema.** The `mob-group` property set beyond `groupId` is owned by `world-and-encounters` (F8).
- **Isometric timing.** If the MVP's visual identity requires the diamond look, it must be scheduled before content lock or accepted as post-MVP. The kernel grid does not change either way.
- **Map size cap.** 256 × 256 is a judgment call. Raising it is a spec change; no MVP map is expected to approach it.
