# Frontend Standards — SUFOB View Layer

Status: Accepted baseline. Source of truth: ADR-001 (renderer, PixiJS v8 + React HUD overlay) and ADR-002 (grid projection, orthogonal square grid).

These standards apply to `packages/view/**` and to any code that renders or displays kernel state. They are written from the accepted ADR-001 §2.4 structure and are the rules a frontend change must keep.

## 1. Scope

- Applies to: `packages/view/**` (renderer, HUD, playback, input, debug overlay), the Vite/React toolchain configuration, and the tests under `packages/view/test/**`.
- Does not apply to: `packages/kernel/**` (kernel rules live there; the kernel boundary is enforced by ADR-000 and ADR-001), content authoring (`content/**`, owned by world-progression-designer), or backend work.

## 2. Dependency direction

- `@sufob/view` depends on `@sufob/kernel`, `pixi.js`, `react`, and `react-dom`.
- `@sufob/kernel` never imports any renderer, UI, or platform package. ADR-000 §2.5 already blocks `phaser`, `pixi.js`, `react`, `react-dom` and `@sufob/view` imports in `packages/kernel/src/**`; no kernel rule changes here.
- The kernel boundary is enforced by layered checks: TypeScript library isolation (kernel uses `lib: ["ES2022"]`, `types: []`), ESLint restricted imports/syntax, the `pnpm check:boundaries` probes, and review.

## 3. Kernel boundary inside the view

- Kernel snapshots and events are plain data (typed, integer-only where grid state is involved). The view maps them to display objects; no PixiJS or React type appears in a kernel signature.
- The view never validates rules itself; it sends typed Commands and renders the kernel result (including errors) returned by the kernel.

## 4. Single canvas controller

- One `CanvasController` owns the PixiJS `Application`, tile layers, entity sprites, and the debug layer.
- It is created outside React and mounted into a single DOM element (the `#canvas-root` mount point).
- React never creates, holds, or reconciles PixiJS objects; no per-cell React rendering on the canvas.

## 5. Coarse HUD snapshots

- React components receive HUD view models (AP, MP, HP, spell bar, combat log lines, inventory) derived from kernel snapshots, at most once per applied kernel event.
- No per-cell or per-frame data crosses into React.

## 6. Ordered playback

- A playback controller consumes the kernel's event list for each command in order.
- Each event maps to one animation; the next starts only when the previous finishes.
- Display objects are rebuilt or updated from the kernel snapshot after the batch, so the screen cannot drift from kernel state.

## 7. Input mapping

- Pointer and keyboard events go through the pure `screenToGrid` projection and a pure input mapper, which emits typed kernel Commands.
- The view does not validate rules; the kernel returns an error for an invalid command and the view shows it.

## 8. Debug overlay

- One PixiJS container on top of the grid, hidden by default, toggled by a key.
- It draws grid coordinates, the Supercover LoS trace, influence/threat heatmaps, and AI leaf scores from data the kernel exposes.
- The view never computes LoS or scores itself.

## 9. Projection

- A single pure module owns the coordinate transform: `gridToScreen(x, y)`, `screenToGrid(px, py)`, and `depthKey(x, y)`.
- Draw order: `depthKey(x, y) * 2 + layerOrder`, with `layerOrder` (ground = 0, entity = 1) assigned once outside any per-frame path.
- The MVP projection is orthogonal square (`tileSize` positive integer; map `tilewidth === tileheight` required); diamond isometric stays deferred (ADR-002).

## 10. Testing

- Pure modules (projection, input mapper) are tested headlessly in the Node environment (no DOM API).
- Canvas controller and HUD shells are covered by typecheck/lint; gameplay behaviour arrives with its slices.

## 11. Toolchain and pins

- Renderer: `pixi.js` 8.23.0; HUD: `react` 19.3.1, `react-dom` 19.3.1.
- Build tooling pinned in the scaffold: `vite` 8.4.1, `@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.3, `@types/react-dom` 19.3.0.

## 12. Gate

- `pnpm verify` (format:check, lint, typecheck, test, check:boundaries) must pass before a view change is reviewed; run twice in a row before review.
- The gate includes a view ESLint block (browser globals, React hooks rules, renderer import guard) and a view typecheck pass.
