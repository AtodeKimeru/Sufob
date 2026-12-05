# Tasks — OpenSpec change `combat-grid-board` (SUF-11)

Branch: `feature/SUF-11-combat-grid-board` (from `main`, HEAD afe429e / main 59250b3). Not on `main`.
Jira: SUF-11
Change: `openspec/changes/combat-grid-board/` (spec-driven schema)
Order: one slice at a time; one commit per slice unless a slice needs more than one. Kernel is pure-TS, integer-only, deterministic, tagged-union results, never throws.

Every task lists the mandatory steps from `docs/openspec-tasks-mandatory-steps.md`, in order. A step that does not apply is marked N/A with a one-line reason.

## Step 0: Create the feature branch (MUST BE FIRST)

✅ **DONE** (prior to this task list)

- Branch: `feature/SUF-11-combat-grid-board`
- Created from: `main`
- Change: `openspec/changes/combat-grid-board/` (spec-driven schema)

## Step 1: Spec delta and fixtures before code

- [x] `openspec/changes/combat-grid-board/proposal.md` — Written (orchestrator)
- [x] `openspec/changes/combat-grid-board/design.md` — Written (simulation-architect)
- [x] `openspec/changes/combat-grid-board/specs/kernel-contract/spec.md` — Written (simulation-architect); `kernel-contract` delta, ADDED requirements R1–R5 only, existing floor-division requirement untouched. Each requirement has Given/When/Then scenarios.
- [x] Fixture file: `fixtures/grid/board.json` — envelope `fixtureVersion: 1`, `spec: openspec/specs/kernel-contract/spec.md#<heading-slug>`, cases covering every numeric behavior rule with separating data. Heading slugs (GitHub-style, lowercase, runs of non-alphanumeric collapsed to `-`):
  - `grid-model-cell-gridbounds-isinbounds-cellindex`
  - `maprules-rule-type` (no fixture: R2 is type-level only, per review NB2 option (a); spawn ordering is enforced by the ADR-002 F4 parser card)
  - `board-creation-createcombatboard`
  - `validated-placement-placecombatant`
  - `occupancy-queries-and-determinism-combatantat-combatantsonboard`
  Kernel-developer owns this fixture; it must resolve under the fixture probe (resolution order: non-archived change deltas first, then canonical `openspec/specs/`).

## Step 2: Failing tests before implementation (MANDATORY)

- [x] Convert `fixtures/grid/board.json` cases into vitest tests (one `it` per case, one rule boundary per case).
- [x] Run `pnpm test` before implementation exists; confirm tests fail for the right reason (missing module/export).
- [x] Save failing output to `openspec/changes/combat-grid-board/reports/2026-12-05-failing-tests.md`. "It would have failed" is not evidence.
- Owner: kernel-developer.

## Step 3: Review and update existing tests (MANDATORY)

- [x] Identify existing tests whose behavior the change alters (none expected; grid is additive).
- [x] Review `packages/kernel/test/floor-divide.test.ts`, `character-creation.test.ts`, `progression.test.ts` for conflicts with new exports/index changes.
- [x] Record: N/A (no existing tests reference grid/board fields; no conflicts found) — or record the conflict and its fix.
- Save justification to `openspec/changes/combat-grid-board/reports/2026-12-05-test-review.md` if anything is deleted/changed.
- Owner: kernel-developer (reviews own slice); spec-driven-dev confirms.

## Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)

- [x] Run `pnpm verify` (format:check, lint, typecheck, test, check:boundaries) after implementation; confirm pass.
- [x] Run `pnpm verify` again; second run must also pass (idempotent).
- [x] Run `pnpm spec:validate` to confirm fixture spec references resolve (all fixtures pass).
- [x] Save output summary to `openspec/changes/combat-grid-board/reports/2026-12-05-verify.md`: commands, pass/fail counts, any deviation.
- Owner: spec-driven-dev (executes); never ask the user to run the gate.

## Step 5: Boundary probes (MANDATORY — `check:boundaries` exists)

- [x] `pnpm check:boundaries` passes: DOM API in kernel source fails typecheck, `Math.random()` fails lint, every fixture `spec` reference resolves.
- [x] Record result in `openspec/changes/combat-grid-board/reports/2026-12-05-boundary-probes.md`.
- Owner: spec-driven-dev (runs as part of `pnpm verify`).

## Step 6: Adversarial review (MANDATORY)

- [x] Launch `adversarial-reviewer` with the commit range and change name `combat-grid-board`.
- [x] Findings are blocking until fixed in artifacts and code, or explicitly accepted by the user; record acceptance in `openspec/changes/combat-grid-board/reports/2026-12-05-adversarial-review.md`.
- [x] Re-run `pnpm verify` after any code changes; gate passes.
- Owner: spec-driven-dev launches; adversarial-reviewer reviews (never self-review).

## Step 7: Manual playtest (MANDATORY when playable)

- [x] N/A — No view layer exists (`packages/view` does not exist); no human keyboard/mouse interaction is possible or required. All spec scenarios verified headlessly via fixture-driven vitest tests (Step 2). Recorded as a design defect would be required only if a human were needed.
- Owner: N/A.

## Step 8: Update technical documentation (MANDATORY)

- [x] No ADRs introduced by this change (no new decision that constrains future work; ADR-002 already fixes geometry/occupancy).
- [x] No README setup steps change (kernel operation, not user-facing at this stage).
- [x] No `AGENTS.md` rules change (no new agent or permission needed).
- [x] Record: N/A — No documentation changes required.
- Do NOT edit `openspec/specs/**` here; canonical specs are produced from deltas at archive time.
- Owner: spec-driven-dev.

## Implementation checklist (kernel-developer's scope)

### T1 — Grid primitives + MapRules type + fixture + failing tests (Done when: fixture exists, `cell.ts`/`map/types.ts` exist, tests pass green)

- [x] New file: `packages/kernel/src/grid/cell.ts` — `Cell`, `GridBounds`, `isInBounds`, `cellIndex` per design D1 (exact integer arithmetic, row-major `y * width + x`, `undefined` for OOB).
- [x] New file: `packages/kernel/src/map/types.ts` — `MapRules`, `MapClass`, exit/spawn types per design D2 (type only; board consumes `mapClass`/`width`/`height`/`collision`).
- [x] Fixture: `fixtures/grid/board.json` (Step 1).
- [x] Vitest tests for cell/index/bounds/MapRules derived from fixture; run before code exists, confirm failing; now pass green (49 tests).
- [x] Full TypeScript, zero `any`; integer-only; no DOM/React/Node deps.

### T2 — Combat board + placement + occupancy + exports + passing tests (Done when: `board.ts` exists, placement/occupancy tests pass, exports wired)

- [x] New file: `packages/kernel/src/grid/board.ts` — `CombatBoard`, `createCombatBoard`, `placeCombatant`, `combatantAt`, `combatantsOnBoard` per design D3–D6 (tagged unions `{ ok: true, value } | { ok: false, error }`, validation order fixed, immutable, never throws, `combatantsOnBoard` sorted by `(cell.y, cell.x)`).
- [x] Vitest tests for board creation/placement/occupancy derived from fixture; confirm passing after implementation.
- [x] Wire exports into `packages/kernel/src/index.ts` (new types + functions).
- [x] No `Math.random`, `Date.now`, `new Date`, timers; no `Object.keys`/`Set` insertion-order dependence.

### T3: Typed error codes, unknown boards, empty-id rule (review B1, B2, N1, N2; Done when the new fixture cases pass and the D7 exports match)

- [x] Fixture cases added to `fixtures/grid/board-creation.json` and `placement.json` (`expected.error` codes plus multi-failure order cases), and to `occupancy.json` (unknown-board queries), per the updated spec R3–R5.
- [x] Tests assert exact error codes; run before the code change and confirm they fail for the right reason; output appended to `reports/2026-12-05-failing-tests.md`.
- [x] `board.ts`: `BoardCreationError` and `PlacementError` unions, `PlacementResult` split, empty-id check, validation order per D3/D4/D4b, unknown-board behavior per D4a.
- [x] `index.ts` exports match D7 exactly.

### T4: Second-review fixes (NB1, NB2, NN1, NN3, NN4; Done when the vacuous R2 test is gone, `Exit` is exported, and the new fixture cases pass)

- [x] Fixture cases added (spec-driven-dev via script; coverage of existing behavior, so no red state expected): `board.json` gains `spec-in-bounds-5-5-in-10x10`, `spec-row-major-3-2-is-23`, `spec-oob-5-5-in-5x5`; `board-creation.json` gains `reject-non-integer-height`.
- [x] Remove the local-array sort test in `grid-cell.test.ts` (R2 has no runtime behavior); optionally add a type-level test for "MapRules exits and spawns are typed with Cell".
- [x] Export `Exit` from `index.ts` (D7).
- [x] Reword the `map/types.ts` doc comment so it does not claim the kernel sorts spawns.

## Spec Sync and Archive (Post-Implementation)

- [x] Sync `kernel-contract` delta spec to main: `openspec/specs/kernel-contract/spec.md` extended with R1–R5 (per `openspec-archive-change` sync rules).
- [x] Update fixture references to canonical spec paths if needed.
- [x] Gate verification: format, lint, typecheck, test, boundaries all pass; `pnpm spec:validate` passes.
- [x] Archive: `openspec-archive-change` skill; `git mv` the change dir to `openspec/changes/archive/YYYY-MM-DD-combat-grid-board/` (record the `mv` substitution in the archive report); update SUF card to Done; comment the commit list.

## Deviations from `docs/openspec-tasks-mandatory-steps.md`

| Step | Deviation | Reason |
|------|-----------|--------|
| 5 | Boundary probes are mandatory, not N/A | `scripts/check-boundaries.mjs` now exists (bootstrap-toolchain landed it); `pnpm verify` includes it. |
| 1, 2 | Fixtures created by spec-driven-dev via shell from kernel-developer JSON; commands run by spec-driven-dev | Subagents had no shell, and the write tool is denied under `fixtures/` |
| 4 | spec-driven-dev ran `npx prettier --write` on `board.ts` and `index.ts` (kernel-developer files) | kernel-developer has no shell; scoped to those two files, `pnpm format` not run |
| 4, 5 | Gate file `scripts/check-boundaries.mjs` edited by simulation-architect; spec-driven-dev ran every gate command | Hang fix needed to run Step 4; simulation-architect had no shell (see `reports/2026-12-05-gate-fix.md`) |
| 7 | N/A: headless tests only | No `packages/view` exists; playtest is simulation test via fixture-driven vitest tests, not human keyboard. |

## Verification checklist for `tasks.md`

- [x] Step 0 (feature branch) is first.
- [x] Fixture-first step is present (fixture before code).
- [x] Step 4 requires two consecutive `pnpm verify` runs and a report under `openspec/changes/combat-grid-board/reports/`.
- [x] Boundary-probe step is present (mandatory; `check:boundaries` exists).
- [x] Adversarial-review step is present.
- [x] Manual playtest step is present; N/A with reason.
- [x] Documentation step is present; N/A with reason.
- [x] Report paths follow `openspec/changes/combat-grid-board/reports/`.
- [x] No step references curl, a database, or a running server.
