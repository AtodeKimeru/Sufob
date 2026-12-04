# Proposal: Bootstrap the repository toolchain (SUF-16)

## Why

`pnpm verify` cannot pass on `main` today. ADR-000 §4 lists the gaps: no root or package tsconfigs, no ESLint config, no Prettier config or ignore file, no vitest config or test, no boundary-probe script, and an `engines` range that admits Node 25. Every later change (kernel contract, combat rules, view) needs a working gate before its first slice, so the toolchain has to land first.

## What Changes

The change implements ADR-000 §5 tasks T1 to T5, in that order. Each task is one reviewed slice inside this change:

- **T1, kernel package and typecheck.** Scaffold `packages/kernel` (`@sufob/kernel`) with the source and test tsconfigs from ADR-000 §2.4. Add a root solution `tsconfig.json` and a root `tsconfig.tests.json`. Run `typecheck` as three passes. Narrow `engines` to `^24.0.0 || >=26.0.0`. Add `*.tsbuildinfo` to `.gitignore`.
- **T2, lint.** Add `eslint.config.js` with typescript-eslint recommended rules and the kernel determinism and import rules from ADR-000 §2.5. Its comment lists what those rules do not catch.
- **T3, test runner and first fixture.** Add `vitest.config.ts`, the first real kernel fixture (envelope from ADR-000 §2.6), the matching `kernel-contract` requirement, and one smoke test that loads the fixture.
- **T4, formatting.** Add `.prettierrc` and `.prettierignore` (`pnpm-lock.yaml`, `node_modules/`, `dist/`, `openspec/`).
- **T5, boundary probes.** Add `scripts/check-boundaries.mjs` with the three probes from ADR-000 §2.8, a `check:boundaries` script appended to `verify`, `.nvmrc` pinned to `24`, and a README setup section that documents the `npx pnpm` install path.
- **ADR-000 review.** adversarial-reviewer reviews ADR-000 against what lands. The ADR status moves from Proposed to Accepted only after its findings are fixed or accepted by the user.

No change is **BREAKING**: there is no released code and no consumer of the gate other than this repository.

## Capabilities

### New Capabilities

- `kernel-contract`: the simulation contract owned by simulation-architect. This change adds only the single requirement that the T3 fixture cites. simulation-architect chooses and specifies that requirement. The rest of the contract (phases, command and event unions, save envelope) arrives in later changes.

### Modified Capabilities

None. `openspec/specs/` is empty.

The toolchain itself has no capability. Its contract is ADR-000, because it describes how the repository is checked, not how the game behaves.

## Out of scope

- **ADR-000 T6 (test-runner write-through and the shell-matcher deny probe).** ADR-000 §5 says T6 does not gate the bootstrap. It gets its own card. By user decision on 2026-12-03, T6 also takes the shell-matcher deny probe, which tests exact matching, prefix matching, chained commands and glob depth in the agent permission rules. Until T6 lands, the matcher behavior in ADR-000 §2.8 item 4 and the "Glob semantics" risk stays a stated, unverified assumption.
- **`packages/view`, `pnpm dev`, and ADR-001 to ADR-003.** The renderer, grid projection and persistence decisions are still open (`docs/prd/scope-mvp.md` §4). Without them there is nothing to scaffold.
- **Kernel rules beyond the T3 requirement.** Phases, commands, events, PRNG behavior and the save envelope each need their own change, fixtures and review.
- **Closing the residual risks in ADR-000 §2.8.** This change does not attempt them. The shell-matcher deny probe moves to T6 (see above).
- **Removing `minimumReleaseAgeExclude` for `@fission-ai/openspec@2.3.0`.** The entry should go once that release passes pnpm's minimum release age, which is a dependency-maintenance task.

## Acceptance criteria

These come from SUF-16. Each is checked by a command or a report, without a human playtest:

1. `pnpm verify` exits 0 on two consecutive runs after T5. Both outputs are saved in `reports/YYYY-MM-DD-verify.md`.
2. `pnpm check:boundaries` fails when any probe stops failing. That means a DOM API in kernel source typechecks, `Math.random()` in kernel source lints clean, or a fixture `spec` reference does not resolve.
3. `pnpm test` fails when the fixture's `expected` value is changed.
4. `pnpm spec:validate` exits 0.
5. Root tooling files and `scripts/**` are authored only by simulation-architect, and package files only by kernel-developer. The commit history and the adversarial review show this split.
6. ADR-000 has been reviewed by adversarial-reviewer, with every finding fixed or accepted by the user in `reports/YYYY-MM-DD-adversarial-review.md`.

## Open questions for design

- **Shell-matcher deny probe: resolved, moved to T6 (user decision, 2026-12-03).** The design session for this question failed (see `reports/2026-12-03-propose.md`, deviation 6), so the user decided placement as a scope decision. The probe is out of scope for SUF-16 and moves to T6. Because ADR-000 §2.8 item 4 and the "Glob semantics" risk both say "T1 adds the probe", simulation-architect must amend those two places and the §5 T6 row so the ADR agrees with this decision. The edit lands in the T5 slice, together with the D6 item 4 amendment to §2.8 item 4, which is anchored on the sentence that this edit replaces.
- **Docs that go stale at T5.** Two places describe `check:boundaries` as pending: `openspec/config.yaml` (`context`, owned by spec-driven-dev) and `docs/openspec-tasks-mandatory-steps.md` Steps 4 and 5. No agent in the roster is allowed to edit the second file. design.md must name who updates it.

## Impact

- **New files.**
  - Root: `tsconfig.json`, `tsconfig.tests.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc`, `.prettierignore`, `.nvmrc`, `README.md`, `scripts/check-boundaries.mjs`.
  - Kernel package: `packages/kernel/{package.json,tsconfig.json,tsconfig.test.json,src/index.ts}` and one test under `packages/kernel/test/`.
  - Fixtures: one file under `fixtures/kernel/`.
- **Modified files.** `package.json` (`engines`, the `typecheck` and `verify` scripts, a new `check:boundaries` script), `.gitignore`, `docs/adr/ADR-000-tooling-bootstrap.md` (status, plus any fixes from review), and `openspec/config.yaml` (`context` once T5 lands).
- **Dependencies.** No new dev dependencies are expected. `@sufob/kernel` starts with zero runtime dependencies (ADR-000 §2.4). If one is needed, it requires an ADR amendment first.
- **Agents.** simulation-architect owns the root files. kernel-developer owns `packages/kernel/**`. T1 and T3 are joint tasks: the architect lands the root files first, then kernel-developer lands the package files, with spec-driven-dev sequencing the two (ADR-000 §2.8 item 5).
