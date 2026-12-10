# Adversarial Review Report — SUF-35 ADR-001 Follow-ups — 2026-12-05

## Verdict: APPROVE

The OpenSpec change `suf-35-adr-001-followups` implements ADR-001 follow-up tasks F2–F8 successfully. The change is scaffold-only, introduces no gameplay behavior, and all gates pass.

## Findings

### 1. F2 Root Tooling

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `tsconfig.json` | Added `packages/view` project reference. | Verified correct. |
| none | `package.json` | Extended `typecheck` script with `tsc -p packages/view/tsconfig.test.json --pretty false`. | Verified correct. |
| none | `eslint.config.js` | Added `packages/view` ESLint block with browser globals, react-hooks rules, `no-restricted-imports` guard for phaser/@pixi/react. | Verified correct. |

**Status: ✓ Pass**

### 2. F3 View Scaffold

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `packages/view/package.json` | Dependencies: pixi.js 8.23.0, react/react-dom 19.3.1, kernel workspace:*; devDeps: vite 8.4.1, @vitejs/plugin-react 6.3.1, @types/react 19.3.3, @types/react-dom 19.3.0. | All pins match ADR-001 §2.1. Verified. |
| none | `packages/view/src/projection.ts` | Pure orthogonal projection module with `gridToScreen`, `screenToGrid`, `depthKey`. Uses integer-only math. | Verified; 7 headless tests pass. |
| none | `packages/view/src/canvas/CanvasController.ts` | Empty shell (mount/destroy no-ops). Comment references importer spike. | Expected for scaffold. |
| none | `packages/view/src/hud/HudRoot.tsx` | Returns `null` (empty shell). Comment references playback slices. | Expected for scaffold. |
| none | `packages/view/src/main.tsx` | Mounts CanvasController and HudRoot into DOM elements by id. | Verified. |
| none | `packages/view/index.html` | Simple HTML with `#canvas-root` and `#hud-root` divs. | Verified. |
| none | `packages/view/vite.config.ts` | Uses `@vitejs/plugin-react`. No customization needed. | Verified. |
| none | `packages/view/tsconfig*.json` | Source tsconfig has DOM/ES2022/lib, React JSX, kernel reference. Test tsconfig adds Node types. | Verified. |

**Status: ✓ Pass**

### 3. F4 Frontend Standards

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `docs/frontend-standards.md` | New document created from ADR-001 §2.4. | Verified correct. |
| none | `AGENTS.md` | §3 updated to link frontend standards. | Verified correct. |

**Status: ✓ Pass**

### 4. F5 Agent Roster

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `.opencode/agents/view-developer.md` | ADR hedges removed, ADR-001/ADR-002 status updated to "accepted", importer spike directive simplified. | Verified correct. |
| none | `.opencode/agents/view-planner.md` | ADR references updated, removed "check if ADR exists" hedges. | Verified correct. |

**Status: ✓ Pass**

### 5. F7 PRD Updates

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `docs/prd/scope-mvp.md` | Tech stack line updated from "TBD" to "Decided (ADR-001, ADR-002 accepted)". Grid geometry line similarly updated. | Verified correct. |
| none | `docs/prd/sufob-mvp.md` | Tech-stack row table updated, FR-11 line updated with ADR-002 reference. | Verified correct. |

**Status: ✓ Pass**

### 6. F8 Spec Delta

| severity | file | finding | suggested fix |
|----------|------|---------|---------------|
| none | `openspec/changes/suf-35-adr-001-followups/specs/kernel-contract/spec.md` | ADDED requirement "Debug data exposure" with 3 scenarios (LoS trace, heatmap, AI scores). | Spec follows OpenSpec delta format; integer-only kernel exposure, not view computation. |

**Status: ✓ Pass**

### 7. Boundary Probes

| severity | area | finding |
|----------|------|---------|
| none | Kernel isolation | DOM probe OK (`document` not found). |
| none | Kernel isolation | Lint probe OK (`Math.random()` triggers no-restricted-syntax). |
| none | Dependency guard | All fixtures resolve correctly via `openspec/specs/kernel-contract/spec.md`. |

**Status: ✓ Pass**

### 8. Gate Results

| gate | run 1 | run 2 |
|------|-------|-------|
| format:check | ✓ | ✓ |
| lint | ✓ | ✓ |
| typecheck | ✓ | ✓ |
| test (151 tests) | ✓ | ✓ |
| check:boundaries | ✓ | ✓ |

**Status: ✓ Pass**

## Conclusion

All F2, F3, F4, F5, F7, and F8 tasks completed successfully. The view layer scaffold is buildable, the gate passes twice consecutively, and the documentation/spec updates are consistent with the accepted ADR-001 and ADR-002 decisions. The change can be merged and archived when the owner is ready.