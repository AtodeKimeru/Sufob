# ADR-001: Renderer and HUD Overlay

- **Status:** Accepted
- **Date:** 2026-12-04
- **Owner:** simulation-architect
- **Jira:** SUF-19
- **Supersedes:** none
- **Related:** ADR-000 tooling bootstrap (boundary rules, §2.4 and §2.5), ADR-002 grid projection (accepted, square orthogonal), ADR-003 persistence and desktop packaging (accepted, IndexedDB, browser-only MVP, desktop wrapper deferred)

## 1. Context

SUFOB keeps every game rule in `@sufob/kernel`, a pure-TypeScript simulation behind a command/event boundary (`docs/prd/_sufob.md`, ADR-000). The view layer renders kernel snapshots, plays kernel events back in order, and turns user gestures into typed Commands. ADR-001 (renderer, PixiJS v8 + React HUD) is accepted; ADR-002 (projection, orthogonal) is accepted; ADR-003 (persistence) is accepted: saves use IndexedDB, the MVP ships browser-only, and the desktop wrapper is deferred to a later ADR. The renderer choice is PixiJS v8.

The view has these jobs, taken from `.opencode/agents/view-developer.md` and the project's hard rules:

1. One canvas controller owns the grid. No per-cell React components; React gets coarse HUD snapshots only.
2. Kernel events (move, cast, damage, AP/MP change, turn change) animate one after another, and the kernel state never changes from the view.
3. Maps come from Tiled. LDtk has no isometric support, and ADR-002 has chosen orthogonal for the MVP with diamond deferred (ADR-002 accepted, square orthogonal).
4. Screen-to-grid picking goes through exactly one reversible coordinate transform, so the kernel only sees integer `(x, y)`.
5. A toggleable debug overlay shows grid coordinates, the Supercover LoS trace, influence/threat heatmaps and AI leaf scores.
6. One developer writes and maintains all of it.

**This decision is not backed by measurements.** The agent roster says ADR-001 is proposed by view-developer and decided by simulation-architect "based on measured data" from the importer spike. That spike has not run, and no SUFOB measurement of bundle size, load time, RAM or frame time exists. By explicit user decision on 2026-12-04, recorded in a comment on SUF-19, the renderer is chosen now on qualitative grounds, and this overrides the roster rule for ADR-001 only. To keep the override honest, §2.6 lists reopen conditions that the spike checks later, and §5 re-scopes the spike from a comparison to a validation of this choice.

**Figures from `docs/prd/_sufob.md` are not SUFOB measurements.** That brief cites "sub-megabyte web bundles" and desktop installer and RAM ranges taken from developer comparison blogs. This ADR uses none of them as evidence. Where one is mentioned, it is labelled as an unverified third-party figure. `docs/prd/sufob-mvp.md` §5.5 also states that the MVP sets no bundle-size, latency or frame-rate targets, so every numeric threshold in §2.6 is a judgment call made here, and says so.

## 2. Decision

### 2.1 Choice

The view layer uses **PixiJS v8** as a renderer-only canvas library, with an **HTML/CSS/React HUD overlay** in the DOM above the canvas. Phaser 4 is rejected (§3). React stays the HUD, as the PRD proposes.

| Package     | Version (exact) | Role                                              | Source                     |
| ----------- | --------------- | ------------------------------------------------- | -------------------------- |
| `pixi.js`   | `8.23.0`        | Canvas renderer, scene graph, ticker, pointer I/O | npm `latest` on 2026-12-04 |
| `react`     | `19.3.1`        | HUD overlay components                            | npm `latest` on 2026-12-04 |
| `react-dom` | `19.3.1`        | HUD overlay root                                  | npm `latest` on 2026-12-04 |

Versions are exact pins (no `^` or `~`) in `packages/view/package.json`, so a renderer upgrade is a reviewed change. Build tooling (Vite, its React plugin, `@types/react`, `@types/react-dom`) is pinned in the scaffold task (§5, F3), not here. `pnpm-lock.yaml` already resolves `vite@8.4.1` as a `vitest` dependency, which is the natural starting point.

**Renderer backend.** The view initialises PixiJS with `preference: 'webgl'`, which is also the v8 default. WebGPU is not used in the MVP. It adds a second backend to test, and nothing in a 2D tactical grid needs it.

### 2.2 Why PixiJS v8 over Phaser 4

Every argument below is qualitative. None rests on a SUFOB measurement.

1. **No second home for game state.** Phaser is a game framework: scenes with a `preload`/`create`/`update` lifecycle, a scene registry and per-object data managers, game objects that carry input and physics state. Each of these is a sanctioned place to keep game state, which is exactly what the kernel boundary forbids. PixiJS v8 is a scene graph and a renderer. A `Container` or `Sprite` holds only display properties, so the natural design is the one SUFOB needs: kernel snapshot in, display objects out.
2. **Event playback is SUFOB-specific anyway.** Phaser 4 ships tweens and timelines; PixiJS ships neither. The kernel's ordered event queue still needs a SUFOB-owned playback controller (dequeue an event, run its animation, wait, apply the next snapshot), and that controller exists whichever renderer is chosen. The extra cost under PixiJS is a small easing and interpolation helper driven by `app.ticker`. That is a few dozen lines, and the cost is accepted.
3. **Tiled import is not a renderer feature for SUFOB.** Collision, LoS and spawn layers must reach the kernel as integer grid data, so the content loader parses Tiled JSON outside the renderer regardless of the choice. The view then only draws tile layers from that parsed data at positions given by the projection module (§2.3). Phaser's Tiled loader would duplicate the parse and introduce its own tile coordinate model next to the kernel's.
4. **One coordinate transform, not two.** Phaser tilemap layers offer their own world-to-tile conversion. Using it would create a second transform beside the one SUFOB requires; ignoring it wastes the main reason to adopt Phaser's tilemaps. PixiJS has no tile model, so the SUFOB projection module is the only transform.
5. **Glue code for one developer.** PixiJS requires more hand-written glue: playback, a tile drawer, camera pan and zoom. Phaser requires less glue but more framework discipline: lint and review must keep game state out of scenes for the life of the project. A one-time, testable amount of glue is preferred over a permanent constraint enforced by review.

### 2.3 Compatibility with ADR-002 (projection)

The renderer never decides projection. A single pure module in `packages/view`, `projection`, exports the only coordinate transform: `gridToScreen(x, y)` and `screenToGrid(px, py)`, which return integer cells or "no cell". Draw order (depth sorting) is part of the same module. It is plain TypeScript with no PixiJS import, so it can be unit-tested headlessly.

- **Orthogonal:** `gridToScreen` is a scale and offset. `depthKey(x, y) = y * gridWidth + x`; draw order is row-major.
- **Diamond isometric:** `gridToScreen` is the standard 2:1 diamond transform; `screenToGrid` inverts it and floors to the containing diamond. `depthKey(x, y) = (x + y) * gridWidth + x`; `x + y` is the row, `x` breaks ties within it.

`depthKey` is a single integer, unique per cell in both projections, so cells have a total order that does not depend on insertion history, `Array.prototype.sort` stability, or save/load timing. A cell is not a display object, though: the ground tile and the entity sprite standing on it (§2.4 items 3 and 7 name these as the only per-cell containers; the debug layer is a single top-level container, not per-cell, and is excluded here) can both occupy the same cell, and `depthKey` alone does not order them against each other. The view fixes this with one more integer, `layerOrder`, a per-category constant (ground = 0, entity = 1) assigned once, outside any per-frame path. The `zIndex` PixiJS actually sorts on is `depthKey(x, y) * 2 + layerOrder`, written when an object's cell or category changes, never every frame. This assumes at most one ground tile and at most one entity per cell; the kernel's grid model (`kernel-contract`) must hold that invariant, or this scheme needs a third slot before it is implemented. `sortableChildren` re-sorts a container only when it is marked dirty by a `zIndex` write or a child add, so there is no per-frame sort by design; `RenderLayer` with a custom `sortFunction` is the fallback if this scheme ever proves insufficient. Switching projection changes this module and the tile art, not the renderer. Staggered isometric indices and hexagonal grids are out of scope for ADR-001 and must not leak into the kernel either way (ADR-002 owns that decision).

### 2.4 Kernel boundary and view structure

These rules hold for `packages/view` from its first commit:

1. **Dependency direction.** `@sufob/view` depends on `@sufob/kernel` and on `pixi.js`, `react`, `react-dom`. The kernel never imports any of them. ADR-000 §2.5 already blocks `phaser`, `pixi.js`, `react`, `react-dom` and `@sufob/view` imports in `packages/kernel/src/**`; no kernel rule changes here.
2. **No PixiJS or React types in the kernel.** Kernel snapshots and events are plain data. The view maps them to display objects; nothing from `pixi.js` appears in a kernel signature.
3. **Single canvas controller.** One `CanvasController` owns the PixiJS `Application`, the tile layers, entity sprites and the debug layer. It is created outside React and mounted into one DOM element. React never creates, holds or reconciles a PixiJS object, so no PixiJS-React binding library is used.
4. **Coarse HUD snapshots.** React components receive HUD view models (AP, MP, HP, spell bar, combat log lines, inventory) derived from kernel snapshots, at most once per applied kernel event. No per-cell or per-frame data crosses into React.
5. **Ordered playback.** A `PlaybackController` consumes the kernel's event list for each command in order. Each event maps to one animation; the next starts only when the previous finishes. Display objects are rebuilt or updated from the kernel snapshot after the batch, so the screen cannot drift from kernel state even if an animation is skipped.
6. **Input mapping.** Pointer and keyboard events go through `screenToGrid` and a pure `InputMapper`, which emits typed kernel Commands. The view does not validate rules; the kernel returns an error for an invalid Command and the view shows it.
7. **Debug overlay.** One PixiJS `Container` on top of the grid, hidden by default, toggled by a key. It draws grid coordinates, the Supercover LoS trace, heatmaps and AI leaf scores from data the kernel exposes. The view never computes LoS or scores itself. The exact debug data shape is a `kernel-contract` question, not decided here.

### 2.5 Compatibility with ADR-003 (persistence and packaging)

PixiJS and React run in any modern browser and in a WebView. A Tauri v2 or Electron wrapper can load the same Vite build. ADR-003 ships the MVP browser-only and leaves the choice of wrapper to a later ADR. Persistence (localStorage, IndexedDB or a wrapper file API) sits behind a save port outside the renderer and is not affected by this decision.

### 2.6 Reopen conditions

The decision goes back to simulation-architect for review if the validation spike (§5, F1) or later view work shows any condition below. "Reopen" means review, not automatic reversal: the review may keep PixiJS, switch to Phaser 4, or pick another option from §3.

- **R1, picking error.** `screenToGrid` returns a wrong cell for any tested point on the spike map (every cell centre, plus points 1 px inside each cell edge), and the cause is PixiJS rather than the projection module. _Basis:_ correctness, not a judgment call. The target is 0 errors.
- **R2, depth order.** For the spike map, the draw order PixiJS renders does not match the order `depthKey(x, y) * 2 + layerOrder` (§2.3) produces, for orthogonal or for diamond isometric, with 0 inversions allowed against that key. _Basis:_ correctness, not a judgment call. _Attribution:_ first check whether every object's assigned key matches what §2.3 specifies for its cell and category; if the keys are correct and PixiJS still renders a different order, the cause is PixiJS (a `sortDirty` bug, a `RenderLayer`/`renderGroup` mismatch, or a non-stable sort), not the projection module, and R2 fails against PixiJS. The clause does not presume an outcome; it only orders where to look first.
- **R3, stateless playback.** Kernel events cannot be played back in order without storing game state on display objects. The view must be rebuildable from the latest kernel snapshot at any point. _Basis:_ capability check against §2.4 item 5, pass or fail.
- **R4, bundle size.** The production build of the spike entry (PixiJS, React and spike code, no game art) exceeds 500 KB gzip. _Basis:_ judgment call. It is a generous ceiling for a 2D web game with no MVP target (`sufob-mvp.md` §5.5), and it is not derived from any published figure.
- **R5, frame time.** Median frame time exceeds 16.7 ms on the development machine, idle on a 20 × 20 grid with 30 animated sprites, depth sorting active (R2) and the debug overlay on. _Basis:_ 16.7 ms is one frame at 60 Hz. The grid and sprite counts are a judgment call, sized above a DOFUS-style combat map. Any cost from `sortChildren` is measured here, not asserted separately.
- **R6, cold load.** Cold load of the spike page from `vite preview` on the development machine takes more than 2 s to the first rendered frame. _Basis:_ judgment call. A local load slower than this points to a packaging or asset problem worth reviewing before content grows.
- **R7, glue size.** Hand-written renderer glue (playback, easing helper, tile drawer, camera), excluding tests and the projection module, exceeds 800 lines of TypeScript before the first combat slice ships. _Basis:_ judgment call. It approximates the point where Phaser's built-ins would have saved more than they cost in framework discipline.
- **R8, wrapper support.** PixiJS fails to initialise WebGL inside the desktop wrapper chosen by the later wrapper ADR, on any target platform. R8 is not applicable until that ADR exists, because ADR-003 defers the wrapper. That ADR evaluates R8 and records the result. _Basis:_ capability check, pass or fail.

R4 to R7 need measurement, so they are only evaluated once the spike or a later slice produces numbers on a named machine. A threshold that turns out to be badly calibrated is itself a reason to amend this table, through review, rather than to ignore it.

## 3. Alternatives considered

- **Phaser 4 (`phaser@4.2.1`).** The strongest alternative. It ships tweens, timelines, a Tiled loader with orthogonal, isometric and hexagonal tilemaps, cameras and input. Rejected because its scene and game-object model gives game state a sanctioned home outside the kernel, and its tile coordinate model is a second transform beside SUFOB's projection module (§2.2). The cost of rejecting it: SUFOB writes its own easing helper, tile drawer and camera.
- **PixiJS v8 with WebGPU preferred.** Adds a second backend to test, with no benefit for a 2D grid. PixiJS's issue tracker reports cases where WebGPU initialisation fails instead of falling back to WebGL. It can be revisited later without changing this decision.
- **`@pixi/react` or another React binding.** Puts display objects under React reconciliation, which is the per-cell React pattern the project forbids. The canvas controller owns PixiJS directly.
- **No framework, Canvas 2D API.** Smallest dependency surface, but SUFOB would also write batching, texture atlases, hit areas and a scene graph by hand. That is more glue than PixiJS, with no benefit at the rule level.
- **Godot 4 or another engine with a web export.** Moves the view out of the TypeScript workspace, so the view can no longer import `@sufob/kernel` types directly. The PRD brief's comparison of web export sizes is an unverified third-party figure and is not used here.
- **React DOM or SVG grid without a canvas.** Every cell becomes a DOM node owned by React, which the project forbids.
- **Wait for the importer spike.** The roster's intended path. Overridden by user decision on 2026-12-04 (§1). The spike still runs, as validation (§5, F1).

## 4. Consequences

**Positive**

- Display objects hold display properties only, so the rule "the view never owns game state" matches the library's model instead of fighting it.
- The projection module is the only coordinate transform in the codebase, and it is pure TypeScript that tests without a canvas.
- ADR-002 is accepted (grid projection, orthogonal square), and ADR-003 is accepted (IndexedDB, browser-only MVP): projection lives in one view module, and the build runs in a browser. A WebView build waits for the later wrapper ADR.
- No kernel tooling or lint rule changes. ADR-000 §2.5 already blocks `pixi.js`, `react` and `react-dom` in kernel source.

**Negative / known gaps**

- The decision has no measurement behind it (§1). R4 to R7 in §2.6 are unverified until the spike runs.
- SUFOB writes and maintains its own easing helper, tile drawer, camera pan and zoom, which Phaser 4 would have provided.
- The content loader must parse Tiled JSON itself. This was already true for the kernel's collision, LoS and spawn layers, but the view now depends on the same parsed data for drawing.
- `pnpm dev` and `pnpm build` still do nothing useful until `packages/view` exists.
- `AGENTS.md` §3 still says frontend standards are unwritten, and `.opencode/agents/view-developer.md` still says "Phaser 4 or PixiJS v8". Both are stale once this ADR is accepted (§5).
- Root tooling has no view support yet: no project reference, no DOM-enabled tsconfig, no view lint scope (§5, F2).

## 5. Follow-up tasks

Each task is one small PR. None is implemented in this change, which edits only `docs/adr/ADR-001-renderer.md`.

1. **F1, importer spike re-scoped as validation (view-developer).** The spike no longer compares Phaser 4 and PixiJS v8. It validates PixiJS v8 against §2.6: export the 5-tile test map from Tiled with collision, LoS and spawn layers, draw it with PixiJS through the projection module in both orthogonal and diamond isometric, and record R1 to R8 in `docs/spikes/importer.md` with the machine, browser and build command used. No Phaser build is made. Done when every condition has a pass or fail result, and every measured one has its number.
2. **F2, root tooling for the view (simulation-architect).** Root files only, per ADR-000 §2.8:
   - `pnpm-workspace.yaml`: `packages/*` already covers `packages/view`; no edit expected unless a new dependency needs `allowBuilds`.
   - Root `tsconfig.json`: add a reference to `packages/view`.
   - `typecheck` script: add a pass for the view test project, matching the kernel's.
   - `eslint.config.js`: a `packages/view/**` block with browser globals and React rules; the kernel block is unchanged.
   - `vitest.config.ts`: include view tests; the projection and input-mapper tests run in the Node environment, since they import no DOM API.
   - `pnpm build` and `pnpm dev` already route to `@sufob/view` (ADR-000 §2.7); they work once F3 adds the package scripts.
   - Done when `pnpm verify` exits 0 twice with the empty view package from F3.
3. **F3, `packages/view` scaffold (view-developer, joint with F2).** `package.json` named `@sufob/view` with the exact pins from §2.1; Vite and its React plugin pinned there. `tsconfig.json` with `lib: ["ES2022", "DOM", "DOM.Iterable"]` and `jsx: "react-jsx"`, plus a test tsconfig per the ADR-000 §2.4 pattern. A pure `projection` module with headless tests for both projections, an empty `CanvasController`, and an empty HUD root. Sequenced like ADR-000 T1: root files first (F2), package files second. Done when `pnpm verify` and `pnpm build` exit 0 and `pnpm dev` serves a blank canvas with the HUD root.
4. **F4, frontend standards document.** Write `docs/frontend-standards.md` from §2.4 of this ADR (canvas controller, HUD snapshots, playback, input mapping, no state on display objects). spec-driven-dev then updates `AGENTS.md` §3 to link it in place of the "not written yet" note. The owner of the document is an open question (§7).
5. **F5, agent roster update.** `.opencode/agents/view-developer.md`: change the description from "Phaser 4 or PixiJS v8" to PixiJS v8, and reword the ADR-001 ownership line and the spike description to match F1. Owner is an open question (§7): no agent in the roster, including spec-driven-dev, holds edit permission on `.opencode/agents/**`.
6. **F6, ADR-000 Related line (simulation-architect).** Done: ADR-002 Related line in ADR-000 updated to show acceptance.
7. **F7, PRD open-question entries.** `docs/prd/scope-mvp.md` §4 item 1 and the tech stack row of `docs/prd/sufob-mvp.md` still list the renderer as open. Who edits PRD files is an open question (§7).
8. **F8, debug data in `kernel-contract` (simulation-architect, later change).** Specify how the kernel exposes the LoS trace, heatmaps and AI leaf scores for the debug overlay, with fixtures, so the view never computes them.

## 6. Verification

- This change is docs-only. `pnpm format:check` passes on this file, and `pnpm verify` still exits 0.
- adversarial-reviewer reviews this ADR. The status moves from Proposed to Accepted only after its findings are fixed or accepted by the user.
- When F1 runs, every reopen condition in §2.6 is recorded as pass or fail in `docs/spikes/importer.md`. Any failure sends this ADR back to simulation-architect for review before F3's follow-on view slices continue.
- After F3, a `pixi.js` or `react` import in `packages/kernel/src` still fails `pnpm lint` (ADR-000 §2.5), and the projection module's tests run without a canvas.

## 7. Open questions

- **Frontend standards owner.** simulation-architect may edit only `docs/adr/**` and view-developer only `packages/view/**` and `docs/spikes/**`. No agent is permitted to write `docs/frontend-standards.md` (F4). spec-driven-dev must name an owner or widen a permission.
- **PRD edits.** No agent in the roster owns `docs/prd/**` (F7).
- **Agent roster edits.** No agent in the roster, including spec-driven-dev, holds edit permission on `.opencode/agents/**` (F5). spec-driven-dev must name an owner or widen a permission.
