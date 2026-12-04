# Tasks — OpenSpec change `bootstrap-toolchain` (SUF-16)

Branch: `feature/SUF-16-toolchain-bootstrap` (from `origin/main` 813ae31, unpushed)
Jira: SUF-16
Order: T1 → T2 → T3 → T4 → T5 (design decision D3). One commit per slice unless a slice needs more than one. T6 is out of scope for SUF-16 (shell-matcher deny probe moved to T6 by user decision, recorded in `proposal.md`).

Every task lists the mandatory steps from `docs/openspec-tasks-mandatory-steps.md`, in order. A step that does not apply is marked N/A with a one-line reason.

## Step 0: Create the feature branch (MUST BE FIRST)

- Branch `feature/SUF-16-toolchain-bootstrap` created from `origin/main` 813ae31. Not on `main`. Unpushed; first push is `git push -u origin feature/SUF-16-toolchain-bootstrap`.

## T1 — Kernel scaffold + root tooling (Done when: `pnpm typecheck` passes; a probe file using `document` in kernel source fails typecheck)

Owner: simulation-architect + kernel-developer (joint, ADR-000 §2.8 item 5). Architect lands root files first, then kernel-developer lands package files; spec-driven-dev sequences.

### Step 1: Spec delta and fixtures before code
- Capability delta `openspec/changes/bootstrap-toolchain/specs/kernel-contract/spec.md` exists (written, strict-valid). T1 implements no numeric behavior, so no T1 fixture; the integer-floor-division fixture comes with T3.

### Step 2: Failing tests before implementation
- **N/A** — T1 scaffolds configuration only; there is no behavior to test and no test file yet. The typecheck probe (`document` in kernel source) is verified at the gate, not as a unit test.

### Step 3: Review and update existing tests
- **N/A** — no existing tests in this change.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)
- Run `pnpm typecheck` (all three passes: `tsc -b`, `tsc -p packages/kernel/tsconfig.test.json`, `tsc -p tsconfig.tests.json`) and confirm it passes.
- Run `pnpm verify` once to confirm the expected pre-T5 failures (`typecheck`/`lint`/`test`/`format:check` still fail where tooling is missing); record both outcomes.
- Save output summary to `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-verify-T1.md`: commands, pass/fail counts, deviations.

### Step 5: Boundary probes
- **N/A** — `scripts/check-boundaries.mjs` does not exist until T5.

### Step 6: Adversarial review (MANDATORY)
- spec-driven-dev launches adversarial-reviewer on the T1 commit range with the change name. Findings are blocking until fixed or explicitly accepted by the user, recorded in `reports/YYYY-MM-DD-adversarial-review-T1.md`.

### Step 7: Manual playtest
- **N/A** — T1 is not playable; no headless fight or state transition exists yet.

### Step 8: Update technical documentation (MANDATORY)
- None for T1 beyond the code itself; ADR-000 amendments land in T5 (D1/D5/D6 item 4).

## T2 — ESLint flat config (Done when: `pnpm lint` passes; a probe file using `Math.random()` in `packages/kernel/src` fails lint)

Owner: simulation-architect (root tooling config).

### Step 1: Spec delta and fixtures before code
- No T2 fixture (T2 implements no numeric behavior).

### Step 2: Failing tests before implementation
- **N/A** — T2 implements lint rules; there is no unit behavior to test. The `Math.random()` probe is verified at the gate.

### Step 3: Review and update existing tests
- **N/A** — no existing tests altered by T2.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)
- Run `pnpm lint` (`eslint .`) and confirm it passes.
- Confirm the `Math.random()` probe file in `packages/kernel/src` fails lint with the `no-restricted-syntax` violation.
- Run `pnpm verify` once; record the expected partial failures (tooling still incomplete).
- Save output summary to `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-verify-T2.md`.

### Step 5: Boundary probes
- **N/A** — `scripts/check-boundaries.mjs` does not exist until T5.

### Step 6: Adversarial review (MANDATORY)
- spec-driven-dev launches adversarial-reviewer on the T2 commit range. Findings blocking until fixed or accepted, recorded in `reports/YYYY-MM-DD-adversarial-review-T2.md`.

### Step 7: Manual playtest
- **N/A** — not playable.

### Step 8: Update technical documentation
- None for T2; ADR-000 amendments land in T5.

## T3 — Vitest + first fixture + `floorDivide` (Done when: `pnpm test` passes and fails when `expected` is mutated)

Owner: simulation-architect + kernel-developer (joint). kernel-developer writes `packages/kernel/**` including the `floorDivide` implementation and `packages/kernel/tsconfig.json`/`tsconfig.test.json`; architect writes `vitest.config.ts` and the root side.

### Step 1: Spec delta and fixtures before code
- Capability delta `openspec/changes/bootstrap-toolchain/specs/kernel-contract/spec.md` exists with the Integer floor division requirement (13 scenarios, including the three rejection scenarios).
- Fixture `fixtures/kernel/integer-floor-division.json` with envelope `fixtureVersion: 1`, `spec: openspec/specs/kernel-contract/spec.md#integer-floor-division`, and cases covering positive, negative, zero-dividend, largest-safe, zero-divisor, non-integer operand, and out-of-safe-range operand. Every case `id` names the distinction it proves.

### Step 2: Failing tests before implementation (MANDATORY)
- Convert the fixture cases into vitest tests that call `floorDivide` from `@sufob/kernel`.
- Run the tests before the implementation exists and record the failing output (missing module / missing export) in `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-failing-tests-T3.md`. "It would have failed" is not evidence.
- The rejection cases (zero divisor, non-integer, out-of-safe-range) fail for the right reason: `ok` is `false` and no `quotient` key once the function exists.

### Step 3: Review and update existing tests
- Identify tests whose behavior T3 alters; none pre-exist in this change. N/A if none.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)
- Run `pnpm test` (`vitest run`) and confirm it passes and fails when `expected` is mutated.
- Run `pnpm verify` once; record partial outcomes.
- Save output summary to `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-verify-T3.md`.

### Step 5: Boundary probes
- **N/A** — `scripts/check-boundaries.mjs` does not exist until T5.

### Step 6: Adversarial review (MANDATORY)
- spec-driven-dev launches adversarial-reviewer on the T3 commit range. Findings blocking until fixed or accepted, recorded in `reports/YYYY-MM-DD-adversarial-review-T3.md`.

### Step 7: Manual playtest
- **N/A** — integer floor division is a pure arithmetic primitive, not playable as a fight or state transition. Not delegated; recorded as a design defect would be required only if a human were needed.

### Step 8: Update technical documentation
- None for T3; ADR-000 amendments land in T5.

## T4 — Prettier (Done when: `pnpm format:check` passes twice in a row)

Owner: simulation-architect (root tooling config).

### Step 1: Spec delta and fixtures before code
- No T4 fixture.

### Step 2: Failing tests before implementation
- **N/A** — T4 implements formatting config; no unit behavior.

### Step 3: Review and update existing tests
- **N/A** — no tests altered.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)
- Run `pnpm format:check` (`prettier --check .`) and confirm it passes twice in a row.
- Confirm `.prettierignore` holds `pnpm-lock.yaml`, `node_modules/`, `dist/`, `openspec/`.
- Run `pnpm verify` once; record partial outcomes.
- Save output summary to `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-verify-T4.md`.

### Step 5: Boundary probes
- **N/A** — `scripts/check-boundaries.mjs` does not exist until T5.

### Step 6: Adversarial review (MANDATORY)
- spec-driven-dev launches adversarial-reviewer on the T4 commit range. Findings blocking until fixed or accepted, recorded in `reports/YYYY-MM-DD-adversarial-review-T4.md`.

### Step 7: Manual playtest
- **N/A** — not playable.

### Step 8: Update technical documentation
- None for T4; ADR-000 amendments land in T5.

## T5 — Boundary probes + `.nvmrc` + README (Done when: `pnpm verify` exits 0 twice, and the script fails if any probe stops failing)

Owner: simulation-architect (root tooling config). This slice lands all D1/D5/D6 ADR-000 amendments before its gate runs.

### Step 1: Spec delta and fixtures before code
- Capability delta and fixture already exist from T3; no new fixture needed.

### Step 2: Failing tests before implementation
- **N/A** — T5 implements a probe script and docs; the behavior under test is the probe's own failure mode, verified by running `pnpm check:boundaries` and confirming it fails when a probe stops failing.

### Step 3: Review and update existing tests
- No tests altered by T5; N/A if none.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)
- Before T5 code lands, `pnpm verify` is expected to fail on missing tooling (baseline recorded in T1–T4 reports).
- After T5 code lands (`scripts/check-boundaries.mjs`, its `package.json` script, `.nvmrc` pinned to `24`, README setup section documenting the pnpm 12.25.1 install step from design D1, with `npx pnpm@12.24.0 install` as a human-only fallback):
  - Run `pnpm verify` twice in a row. The second run must also pass (idempotence).
  - Run `pnpm check:boundaries` and confirm it exits 0 (all probes behaved).
  - Confirm the script exits non-zero if any probe stops failing (DOM probe compiles, lint probe lints clean, or a fixture `spec` does not resolve).
  - Run `pnpm spec:validate`.
- Save output summary to `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-verify-T5.md`: commands, pass/fail counts, any deviation.
- Record the boundary-probe result in `openspec/changes/bootstrap-toolchain/reports/YYYY-MM-DD-boundary-probes-T5.md`.

### Step 5: Boundary probes (MANDATORY once T5 lands)
- `pnpm check:boundaries` passes: a DOM API in kernel source still fails typecheck, `Math.random()` still fails lint, and every fixture `spec` reference resolves (D7).
- The script is committed at `scripts/check-boundaries.mjs`, not manual steps.

### Step 6: Adversarial review (MANDATORY)
- spec-driven-dev launches adversarial-reviewer on the T5 commit range. Findings blocking until fixed or accepted, recorded in `reports/YYYY-MM-DD-adversarial-review-T5.md`.

### Step 7: Manual playtest
- **N/A** — not playable.

### Step 8: Update technical documentation (MANDATORY)
- `openspec/config.yaml` `context` block (spec-driven-dev): replace "which today runs format:check, lint, typecheck and test; `check:boundaries` joins the chain when T5 lands." with "which runs format:check, lint, typecheck, test and check:boundaries, in that order."
- `docs/openspec-tasks-mandatory-steps.md` (the user): Step 4 line 43 and Step 5 heading/body and §5 checklist line 101, per D5 item 3.
- `.opencode/agents/kernel-developer.md` (the user): Gate section lines 71 and 73, per D5 item 3.
- `docs/adr/ADR-000-tooling-bootstrap.md` (simulation-architect): all D1/D5/D6 item 4 amendments (§2.1, §2.6, the two §2.7 rows, §2.8 item 4, §4 `check:boundaries` bullet, §4 `.nvmrc` bullet, §5 T5 row), plus the `npx` search (not only `npx pnpm`) to bring every remaining match in line with D1. The deny probe moves to T6 (user decision): amend §2.8 item 4, the "Glob semantics" risk and the §5 T6 row so the ADR agrees.
- All edits are in the working tree before this slice's `pnpm verify` runs; `format:check` covers `docs/adr/**` and is not in the T4 ignore list.

## T6 — Out of scope for SUF-16

- The shell-matcher deny probe is moved to ADR-000 T6 by user decision (2026-12-03, recorded in `proposal.md`). It tests exact matching, prefix matching, chained commands and glob depth in the agent permission rules. Until T6 lands, that behavior is an unverified assumption in ADR-000 §2.8 item 4. T6 does not gate acceptance of this change (ADR-000 §5).

## Deviations from `docs/openspec-tasks-mandatory-steps.md`

- **Naming collision (Step 6 / §3):** up to five slice reviews plus the re-audit could all fall on 2026-12-03 as `YYYY-MM-DD-adversarial-review.md`. I own `reports/**` and `tasks.md`, so each report is suffixed with the slice (`-T1`, …, `-T5`) and the re-audit gets its own date/suffix. Recorded here as a deviation from the §3 naming rule.
- **`pnpm verify` twice (Step 4):** pnpm cannot start in agent shells on this machine (`ERR_PNPM_NO_MATCHING_VERSION` for `@pnpm/linux-x64@12.25.1`, which is not published; ADR-000 §2.1 describes the failure). D1 decides the fix is a machine setup step: a human installs pnpm 12.25.1 first on the agent shell's `PATH` and confirms a bare `pnpm verify` gets past startup. Until that is done, no slice can pass its gate, and `pnpm spec:validate` is used instead of `pnpm spec:validate` via pnpm (deviation recorded in `reports/2026-12-03-propose.md` deviation 3). No gate-file changes.
- **Manual playtest (Step 7):** marked N/A for all slices; integer floor division is a pure arithmetic primitive and nothing in T1–T5 is playable as a fight or state transition.
- **Boundary probes before T5 (Step 5):** marked N/A for T1–T4 because `scripts/check-boundaries.mjs` does not exist until T5.

## Verification checklist for `tasks.md`

- [x] Step 0 (feature branch) is first.
- [x] Fixture-first step is present (T3 carries the fixture; T1/T2/T4/T5 implement no new numeric behavior).
- [x] Step 4 requires the slice's gate command and a report under `openspec/changes/bootstrap-toolchain/reports/`; T5 requires two consecutive `pnpm verify` runs.
- [x] Boundary-probe step is present; N/A for T1–T4 with reason, mandatory for T5.
- [x] Adversarial-review step is present for every slice.
- [x] Manual playtest step is present; N/A for all slices with reason.
- [x] Documentation step is present for T5 (and N/A elsewhere).
- [x] Report paths follow `openspec/changes/bootstrap-toolchain/reports/`.
- [x] No step references curl, a database, or a running server.
