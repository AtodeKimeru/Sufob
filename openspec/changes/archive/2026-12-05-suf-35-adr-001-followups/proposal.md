# Proposal

## Why

ADR-001 (renderer, PixiJS v8 + React HUD overlay) was accepted on 2026-12-04 (SUF-19) and ADR-002 (grid projection, orthogonal square grid) on 2026-12-04/05 (SUF-21). The accepted ADR-001 §5 lists follow-up tasks (F1–F8) that convert the accepted renderer decision into a buildable view layer. As of 2026-12-05, the implementation follow-ups (F2–F8) of ADR-001 have not landed: `packages/view` does not exist, the root tooling has no view scope, the frontend standards document is unwritten, the agent roster still carries stale ADR-status hedges, the PRD still records the renderer and grid geometry as open decisions, and the kernel-contract has no debug-data shape.

The consequence is that the view layer cannot yet be scaffolded, and the accepted renderer decision has no concrete implementation path. Executing the accepted follow-up tasks F2–F8 (tools, scaffold, standards, roster, PRD sync, debug-data contract) closes that gap with tooling, documentation and spec artifacts only, without inventing gameplay behavior.

## What Changes

- **F2 — Root tooling for the view:** add the `packages/view` TypeScript project reference, extend the `typecheck` script with a view pass, add a `packages/view` ESLint block (browser globals, React rules, renderer import guard), and confirm the Vitest include pattern covers view tests. Done when the gate runs green with the empty view package from F3.

- **F3 — `packages/view` scaffold:** scaffold `@sufob/view` with the exact pins from ADR-001 §2.1 (pixi.js 8.23.0, react/react-dom 19.3.1, kernel workspace dependency), Vite 8 + `@vitejs/plugin-react`, source and test tsconfigs, a pure `projection` module with headless tests, an empty `CanvasController`, an empty React HUD root, and the Vite entry files. Done when `pnpm verify` and `pnpm build` exit 0 and `pnpm dev` serves a blank canvas with the HUD root mounted.

- **F4 — Frontend standards:** write `docs/frontend-standards.md` from ADR-001 §2.4 (dependency direction, single canvas controller, coarse HUD snapshots, ordered playback, input mapping, debug overlay, no state on display objects), and link it from `AGENTS.md` §3 in place of the "not written yet" note.

- **F5 — Agent roster:** update `.opencode/agents/**` (view-developer, view-planner) so the roster states ADR-001 (PixiJS v8 + React HUD) and ADR-002 (orthogonal projection) as accepted, removing stale "check the merge status" / "ADR-001's proposal" hedges.

- **F7 — PRD updates:** update `docs/prd/scope-mvp.md` (§4 tech-stack item and edge-case open questions) and `docs/prd/sufob-mvp.md` (tech-stack row, FR-11 grid-geometry line) so the renderer decision and grid geometry are no longer recorded as open/TBD.

- **F8 — Debug data in `kernel-contract`:** specify the debug data exposed to the debug overlay (LoS visited-cell trace, influence/threat heatmap, AI leaf scores) as pure integer-only kernel data, with fixtures, so the view never computes it.

**Out of scope:** ADR-001 F1 (importer spike re-scoped as validation), ADR-002 F5/F6/F9 content and tooling work beyond the geometry decision, ADR-003 (persistence and packaging), gameplay rendering/animation, HUD features beyond the empty root, any backend work, and any monetization/multiplayer surface.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `kernel-contract`: add a new requirement, **Debug data exposure**, within the existing capability — the kernel-owned, integer-only debug data (LoS trace, heatmap, AI scores) consumed by the view debug overlay.

## Impact

- Code: `packages/view/**` scaffold and root tooling (F2/F3); `packages/kernel/src` debug-data surface untouched at implementation time (F8 is spec-only).
- Documentation/spec: `docs/frontend-standards.md` (F4), `AGENTS.md` (F4), `.opencode/agents/**` (F5), `docs/prd/*` (F7), `openspec/changes/suf-35-adr-001-followups/specs/kernel-contract/spec.md` (F8).
- Dependencies: exact version pins for pixi.js, react, react-dom and the Vite/React build tooling introduced by F3, recorded in ADR-001 §2.1 and mirrored in the scaffold.
- Risks: the frontend-standards owner and PRD-edit owner are open questions from ADR-001 §7; F8 depends on ADR-002 F3 (LoS) existing before fixtures can be exercised, so its delta may need narrowing at archive time.

The plan is ready for review. When you are ready, ask me to apply it.
