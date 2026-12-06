# Design

## Context

ADR-001 accepted PixiJS v8 + React HUD overlay with a kernel-boundary view structure (§2.4: single canvas controller, coarse HUD snapshots, ordered playback, input mapping through a pure mapper, debug overlay). ADR-002 accepted the orthogonal square grid as the MVP projection. The kernel already implements character creation, XP, grid primitives, pathfinding, reachable sets, movement and LoS prerequisites for the debug overlay.

What is missing is the implementation scaffolding that the accepted ADRs assume: root tooling for the view package, the `packages/view` scaffold with the pure projection module, the frontend standards document, the agent roster status, the PRD sync, and the kernel-contract debug-data requirement.

## Goals

- Land the ADR-001 follow-up tasks F2–F8 with minimal, independently verifiable slices.
- Keep the kernel free of renderer/UI types and free of debug-data computations (debug data is kernel-owned).
- Keep every rule testable without a human playtest and without server/database/network.

## Decisions

### D1: Sequencing — F2 and F3 land together, docs and spec follow

- F2 (root tooling) and F3 (`packages/view` scaffold) are joint tasks per ADR-001 (F2: simulation-architect for root files; F3: view-developer for package files, sequenced like ADR-000 T1/T3 — root first, then package).
- The first implementation slice ships F2 + F3 together as one small PR: the root files reference a package that does not exist yet, so the gate would be red between the two steps.
- F4, F5 and F7 are documentation-only and run in parallel afterwards.
- F8 adds a spec delta now but implementation of the debug data waits for the LoS feature (ADR-002 F3) and AI (influence maps, leaf scoring) to exist; the delta fixes the contract shape.

### D2: Projection module — orthogonal MVP only, with the ADR-002 depth scheme

- `packages/view` exposes a pure `projection` module with no PixiJS/React import:
  - `gridToScreen(x, y) = (originX + x * tileSize, originY + y * tileSize)`
  - `screenToGrid(px, py) -> cell | no cell` via floored division, result floored to an integer cell before becoming a Command input.
  - `depthKey(x, y) = y * width + x` (row-major, orthogonal).
  - `zIndex = depthKey * 2 + layerOrder` with layerOrder (ground = 0, entity = 1) assigned once outside any per-frame path.
- The MVP implements the orthogonal projection only; the diamond isometric alternative stays deferred (ADR-002 D2), so headless tests cover the orthogonal projection. Adding diamond later is a projection-module change, not a kernel change.
- Tile size is a positive integer view constant (initially 64, equal to the map `tilewidth`); the MVP requires square tiles (`tileWidth === tileHeight`).

### D3: View structure — shells only in F2/F3, behaviour in later slices

- `CanvasController` is an empty shell in F3: it owns the PixiJS `Application` (WebGL preference), mounts into a single canvas DOM element and exposes mount/destroy. No game logic.
- `HudRoot` is an empty React component in F3 consuming coarse HUD view models (AP/MP/HP/spell bar/combat log) — the shell only, no behaviour.
- Ordered playback, debug overlay behaviour and input-to-command behaviour arrive in later slices; F3 only fixes the seams (dependency direction, single canvas controller, coarse snapshots).

### D4: Frontend standards content

- `docs/frontend-standards.md` is derived from ADR-001 §2.4: (1) dependency direction (`@sufob/view` may depend on `@sufob/kernel`, pixi.js, react, react-dom; kernel never imports view); (2) no PixiJS/React types in kernel signatures; (3) single canvas controller; (4) coarse HUD snapshots at most once per applied kernel event; (5) ordered playback from kernel event list; (6) input mapping through a pure mapper emitting typed Commands; (7) debug overlay from kernel data only.

### D5: Debug data contract (F8)

- The kernel-contract gains a new requirement for debug data: the kernel owns the computation and exposure of the LoS visited-cell trace, influence/threat heatmap and AI leaf scores as pure, integer-only data; the view renders but never computes.
- The LoS trace shape: ordered visited-cell sequence including visibility outcome, integer coordinates, no floating point.
- Heatmap and AI-score shapes: dense row-major integer arrays (heatmap) and integer score components plus candidate plans (AI), deferred implementation-wise until the producing features exist.

### Events / commands

- The future view layers emit typed kernel Commands (Move, CastSpell, EndTurn, Flee) and consume ordered kernel events (move, cast, damage, AP/MP change, turn change). F2/F3 only establish that the seam exists; behaviour follows later.

## Risks / trade-offs

- The frontend-standards owner and PRD-edit owner remain open questions from ADR-001 §7; resolution is required before F4/F7 can be marked done.
- F8's fixtures cannot be exercised until ADR-002 F3 (LoS) and the AI design exist; the delta fixes the contract now and implementation follows those slices.

## Testing strategy

- F3: headless projection tests run in the Node environment (no DOM). TDD: failing projection tests first, then module.
- F2: gate-level only (verify green with empty view package).
- F8: spec-delta only; fixtures follow the ADR-000 §2.6 envelope once the LoS feature lands.
- F4/F5/F7: documentation checks (format:check/lint) and grep-based staleness checks.

## Non-functional considerations

- Determinism: projection returns integers only; floored picking division lives in the view.
- Security: exact dependency pins; no network calls in the view shell.
- Performance: no per-cell React rendering; debug overlay single container.
- Build: Vite dev/build; no WebGPU requirement (WebGL preferred).

## Open questions

- Final version pin for `@vitejs/plugin-react` and `eslint-plugin-react-hooks` / `globals` needed by the view ESLint block (owner: simulation-architect, ADR-000 dependency table).
- Whether F2/F3 PR includes the `@types/react` packages and the kernel project reference (yes, per ADR-001 §2.1 and ADR-000 §2.4 joint-task pattern).
- Owner for `AGENTS.md` §3 edit (F4) and `docs/prd/**` edits (F7).
