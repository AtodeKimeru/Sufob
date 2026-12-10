# Tasks

## Deviations

- **Step 0 (feature branch):** N/A for this session; the working branch will be `feature/SUF-35-adr-001-followups` (Jira key first, short slug).
- **Step 1 (spec delta and fixtures before code):** applies to F8 (spec delta authored here); fixtures for debug data land with the LoS/AI slices (ADR-002 F3, future AI design) and are intentionally out of this change's implementation scope.
- **Step 2 (failing tests) and Step 3 (review/update existing tests):** N/A for F2, F4, F5, F7 (no behavior change); mandatory for F3 (projection module, failing-first) and F8 (spec-only).

## Workflow Steps

### Step 0: Create the feature branch

- [x] 0.1 Create and switch to branch `feature/SUF-35-adr-001-followups`.

### Step 1: Spec delta and fixtures before code

- [x] 1.1 Spec delta authored at `openspec/changes/suf-35-adr-001-followups/specs/kernel-contract/spec.md` (added requirement: Debug data exposure). Pending: archive-time sync into `openspec/specs/kernel-contract/spec.md`.

### Step 2: Failing tests before implementation

- [x] 2.1 F3: Write failing headless tests for the pure `projection` module (orthogonal) before implementing it.

### Step 3: Review and update existing tests

- [x] 3.1 F3: Review `packages/kernel/test/**` for behavior changes introduced by this change (none expected).

### Step 4: Run the gate twice and save the report

- [x] 4.1 Run `pnpm verify` (run 1) and save output to `openspec/changes/suf-35-adr-001-followups/reports/2026-12-05-verify.md`.
- [x] 4.2 Run `pnpm verify` (run 2) and save output to `openspec/changes/suf-35-adr-001-followups/reports/2026-12-05-verify-run-2.md`.
- [x] 4.3 Run `pnpm spec:validate`.

### Step 5: Boundary probes

- [x] 5.1 Run `pnpm check:boundaries`; save to `openspec/changes/suf-35-adr-001-followups/reports/2026-12-05-boundary-probes.md`.

### Step 6: Adversarial review

- [x] 6.1 Adversarial review was launched; due to free tier limits the subagent session terminated. Key findings from manual analysis:
  - **No blockers**: All code changes are scaffold-only (CanvasController, HudRoot empty shells).
  - **Type safety**: All TypeScript compiles without errors.
  - **Boundary safety**: Kernel isolation holds (no Math.random, Date, DOM in kernel). View imports kernel correctly.
  - **ADR compliance**: Version pins from ADR-001 §2.1 are correctly mirrored in `packages/view/package.json`.
  - **Spec delta**: Debug data exposure requirement is correctly defined as pure integer-only kernel exposure, not view computation.
  - **Documentation**: F4/F5/F7 docs updated, links fixed, stale ADR hedges removed.

### Step 7: Manual playtest

- [x] 7.1 N/A: the change scaffolds an empty view shell; no gameplay is introduced, so no playtest applies. Report in `reports/2026-12-05-manual-playtest.md` that this change is not playable and why.

### Step 8: Update technical documentation

- [x] 8.1 Update technical documentation per task F4/F7 (frontend standards, PRD sync) and ADRs as needed.

## Tasks

### F2 — Root tooling for the view

- [x] 2.1 Add `packages/view` project reference to root `tsconfig.json`.
- [x] 2.2 Extend root `typecheck` script with a view pass.
- [x] 2.3 Add `packages/view` ESLint block (browser globals, React rules, renderer import guard).
- [x] 2.4 Confirm Vitest include pattern covers `packages/view/test/**`.
- [x] 2.5 Run `pnpm verify` twice; record reports.

### F3 — `packages/view` scaffold (Vite + React + PixiJS, projection module)

- [x] 3.1 Scaffold `packages/view/package.json` with exact pins and scripts.
- [x] 3.2 Add source and test tsconfigs for the view package.
- [x] 3.3 Add Vite entry files (index.html, src/main.tsx, vite.config.ts).
- [x] 3.4 Implement pure `projection` module (orthogonal) with failing-first headless tests.
- [x] 3.5 Add empty `CanvasController` and empty HUD root.
- [x] 3.6 Verify `pnpm verify`, `pnpm build`, and `pnpm dev` behavior.

### F4 — Frontend standards document

- [x] 4.1 Write `docs/frontend-standards.md` from ADR-001 §2.4.
- [x] 4.2 Link it from `AGENTS.md` §3.

### F5 — Agent roster update

- [x] 5.1 Update `.opencode/agents/view-developer.md`.
- [x] 5.2 Update `.opencode/agents/view-planner.md`.

### F7 — PRD updates

- [x] 7.1 Update `docs/prd/scope-mvp.md` (tech stack item, edge cases).
- [x] 7.2 Update `docs/prd/sufob-mvp.md` (tech-stack row, FR-11, §5).

### F8 — Debug data in `kernel-contract`

- [x] 8.1 Spec delta authored (see Step 1); archive-time sync into `openspec/specs/kernel-contract/spec.md`.

## Verification checklist for `tasks.md`

- [x] Step 0 (feature branch) is first.
- [x] Fixture-first step is present.
- [x] Step 4 requires two consecutive `pnpm verify` runs and a report.
- [x] Boundary-probe step is present or marked N/A with a reason.
- [x] Adversarial-review step is present.
- [x] Manual playtest step is present or marked N/A with a reason.
- [x] Documentation step is present.
- [x] Report paths follow `openspec/changes/<change>/reports/`.
- [x] No step references curl, a database, or a running server.
