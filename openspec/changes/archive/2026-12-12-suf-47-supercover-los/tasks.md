# Tasks

## Step 0: Create the feature branch (MUST BE FIRST)
- [x] 0.1 Create feature branch `feature/SUF-47-supercover-los` from current HEAD — verify: `git branch --show-current` outputs `feature/SUF-47-supercover-los`.

## Step 1: Spec delta and fixtures before code
- [x] 1.1 Spec delta `specs/grid/spec.md` exists with the Supercover LoS requirement and all scenarios — verify: file exists at `openspec/changes/suf-47-supercover-los/specs/grid/spec.md`; `openspec status` shows specs done.
- [x] 1.2 Fixture `fixtures/combat/supercover-corner.json` created by combat-rules-designer — verify: fixture exists with both corner policies, `(2, 1)` case, wall endpoints, and symmetry for all pairs on a small map; cites `openspec/specs/grid/spec.md#Supercover Line of Sight`.

## Step 2: Implementation
- [x] 2.1 Create `packages/kernel/src/grid/los.ts` with `hasLineOfSight`, `hasLoSTrace`, `LoSResult`, `CornerPolicy` — verify: file exists, compiles under `pnpm typecheck`, integer-only arithmetic, reads `blocksLoS`, strict default `strict` policy.
- [x] 2.2 Export LoS primitives from `packages/kernel/src/grid/index.ts` and re-export from `packages/kernel/src/index.ts` — verify: `hasLineOfSight`, `hasLoSTrace`, `LoSResult`, `CornerPolicy` resolve from package root; typecheck passes.

## Step 3: Tests and test review
- [x] 3.1 Write failing tests in `packages/kernel/test/grid-los.test.ts` derived from the fixture — verify: tests fail before implementation (failing output recorded in `reports/2026-12-11-failing-tests.md`).
- [x] 3.2 Tests pass after implementation — verify: `pnpm test -- grid-los` passes; both corner policies, symmetry, `(2, 1)` iteration case, out-of-bounds, same-cell, blocking target, blocking cell before target, origin exempt, determinism all green.
- [x] 3.3 Test review: review existing tests to ensure no regressions or broken tests — verify: recorded in `reports/2026-12-11-test-review.md`. No existing tests deleted.

## Step 4: Verification gate
- [x] 4.1 Run `pnpm verify` twice consecutively — verify: both runs pass (format:check, lint, typecheck, test, check:boundaries); output saved to `reports/2026-12-11-verify.md`.
- [x] 4.2 Run `pnpm spec:validate` — verify: passes; capability deltas coherent with main specs.

## Step 5: Boundary probes
- [x] 5.1 Run boundary probes via `check-boundaries.mjs` — verify: kernel isolation holds, fixture mapping holds; captured in verify report.

## Step 6: Review
- [x] 6.1 Adversarial review via `adversarial-reviewer` with commit range and change name — verify: findings addressed and recorded in `reports/2026-12-11-adversarial-review.md`.

## Workflow follow-up
- Manual playtest: N/A — LoS is a headless, read-only kernel query with no view layer change; nothing to playtest at the keyboard (mandatory step 7 marked N/A).
- Documentation: N/A — LoS introduces no ADR-worthy decision (corner policy `strict` is fixed by ADR-002 §2.6), changes no rule, and is not architectural (no phases/commands/events/save envelope); no ADR, README, or AGENTS.md edit needed (mandatory step 8 marked N/A).
- Archive the change after review requirements are satisfied; sync `specs/grid/spec.md` delta into `openspec/specs/grid/spec.md`, run `pnpm spec:validate`, then archive per the OpenSpec archive skill.
