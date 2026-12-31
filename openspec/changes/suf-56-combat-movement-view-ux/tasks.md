# Tasks

## 1. Verification and Lifecycle

- [x] 1.1 Confirm feature branch `feature/SUF-56-combat-movement-view-ux` exists and is clean (Step 0 — already done)
- [x] 1.2 Run `pnpm verify` first time — format:check, lint, typecheck, test, check:boundaries all pass (Step 4)
- [x] 1.3 Run `pnpm verify` second time — confirms idempotent gate (Step 4)
- [x] 1.4 Run `pnpm spec:validate` — change valid with skip_specs: true (Step 4)
- [x] 1.5 Save verify report to `openspec/changes/suf-56-combat-movement-view-ux/reports/2026-12-31-verify.md` (Step 4)
- [x] 1.6 Launch `adversarial-reviewer` with commit range and change name (Step 6)
- [x] 1.7 Fix any blocking findings or record user acceptance (Step 6) — F1/F2 verified resolved via prettier --check and git branch; F3/F4 non-blocking, fixed in tasks.md and proposal.md
- [ ] 1.8 Archive change via `openspec-archive-change` skill; sync specs; `pnpm spec:validate`; `git mv` to archive (archive follow-up)
- [ ] 1.9 Commit conventional message with SUF-56 key; push; create PR; move Jira SUF-56 to review with PR link (workflow follow-up)

## Deviations

- Step 1 (spec delta and fixtures): N/A — `skip_specs: true` set in `.openspec.yaml`; no spec-level behavior changes; existing `combat-view` spec already covers all SUF-56 behavior
- Step 2 (failing tests before implementation): N/A — all code and tests already exist and pass; no new implementation to drive with failing tests
- Step 3 (review and update existing tests): N/A — no behavior changes, no tests altered
- Step 5 (boundary probes): `scripts/check-boundaries.mjs` ran as part of `pnpm verify` and passed (DOM probe OK, Lint probe OK, all fixture probes OK). Recorded in verify report `reports/2026-12-31-verify.md`.
- Step 7 (manual playtest): N/A — not a playable change; no new user-facing behavior; all logic is unit-tested
- Step 8 (update technical documentation): N/A — no docs invalidated, no rules changed, no ADR needed

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
- Commit, push, create PR, move Jira SUF-56 to review.
