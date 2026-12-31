# Tasks

## 1. Verification and Lifecycle

- [ ] 1.1 Confirm feature branch `feature/SUF-55-combat-movement` exists and is clean (Step 0 — already done)
- [ ] 1.2 Confirm subtask change `suf-63-66-combat-move-subtasks` is archived as `2026-12-31-suf-63-66-combat-move-subtasks` (reference for SUF-55 implementation)
- [ ] 1.3 Run `pnpm verify` first time — format:check, lint, typecheck, test, check:boundaries all pass (Step 4)
- [ ] 1.4 Run `pnpm verify` second time — confirms idempotent gate (Step 4)
- [ ] 1.5 Run `pnpm spec:validate` — change valid with skip_specs: true (Step 4)
- [ ] 1.6 Save verify report to `openspec/changes/suf-55-combat-movement/reports/2026-12-31-verify.md` (Step 4)
- [ ] 1.7 Launch `adversarial-reviewer` with commit range and change name (Step 6)
- [ ] 1.8 Fix any blocking findings or record user acceptance (Step 6)
- [ ] 1.9 Archive change via `openspec-archive-change` skill; sync specs; `pnpm spec:validate`; `git mv` to archive (archive follow-up)
- [ ] 1.10 Commit conventional message with SUF-55 key; push; create PR; move Jira SUF-55 to review with PR link (workflow follow-up)

## Deviations

- Step 1 (spec delta and fixtures): N/A — `skip_specs: true` set in `.openspec.yaml`; no spec-level behavior changes; existing `combat-view` and `kernel-contract` specs already cover all SUF-55 behavior; implementation delivered via subtasks SUF-63 to SUF-66 (change `suf-63-66-combat-move-subtasks`)
- Step 2 (failing tests before implementation): N/A — all code and tests already exist and pass; no new implementation to drive with failing tests
- Step 3 (review and update existing tests): N/A — no behavior changes, no tests altered
- Step 7 (manual playtest): N/A — not a playable change; no new user-facing behavior; all logic is unit-tested via subtask tests
- Step 8 (update technical documentation): N/A — no docs invalidated, no rules changed, no ADR needed

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
- Commit, push, create PR, move Jira SUF-55 to review.