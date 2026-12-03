---
description: Mandatory steps for OpenSpec tasks.md and task execution in SUFOB
alwaysApply: true
---

# OpenSpec Tasks: Mandatory Steps

These rules apply whenever a `tasks.md` is created or updated, and whenever tasks are executed.

## 1. Read `openspec/config.yaml` first

Before writing or updating any `tasks.md`, read `openspec/config.yaml`. It carries the project context and the per-artifact rules that this document does not repeat. If a rule in the config contradicts this document, the config wins and the contradiction is a bug to report.

## 2. Mandatory steps in every `tasks.md`

Every task list includes these steps, in this order. A step that genuinely does not apply is marked "N/A" with a one-line reason in a "Deviations" section; silently dropping it is a defect.

### Step 0: Create the feature branch (MUST BE FIRST)

- Branch name: `feature/SUF-XXX-<slug>` (Jira key first, then a short slug).
- Never work on `main`.

### Step 1: Spec delta and fixtures before code

- The capability delta exists under `openspec/changes/<change>/specs/<capability>/spec.md`.
- Every rule that will be implemented has a fixture under `fixtures/**` using the envelope in ADR-000 section 2.6, citing the canonical `openspec/specs/<capability>/spec.md#<requirement>` path.
- A case whose data cannot separate the rule from its neighbours is a defect, not a weak test.

### Step 2: Failing tests before implementation (MANDATORY)

- Convert the fixtures into tests that fail for the right reason.
- Record the failing output in `reports/YYYY-MM-DD-failing-tests.md`. "It would have failed" is not evidence.
- Never delegate this to the user. The agent writes and runs the failing tests.

### Step 3: Review and update existing tests (MANDATORY)

- Identify tests whose behavior the change alters and update them in the same change.
- Deleting a test requires a one-line justification in `reports/YYYY-MM-DD-test-review.md`.

### Step 4: Run the gate twice and save the report (MANDATORY - AGENT MUST EXECUTE)

- Run `pnpm verify` twice in a row. The second run must also pass; a failure on the second run means the gate is not idempotent and the change is not done.
- `pnpm verify` currently composes `format:check`, `lint`, `typecheck` and `test`. `check:boundaries` joins the chain when T5 lands; until then Step 5 is a separate command.
- Run `pnpm spec:validate`.
- Save the output summary to `openspec/changes/<change>/reports/YYYY-MM-DD-verify.md`, including: commands, pass/fail counts, and any deviation.
- Never ask the user to run the gate. The agent executes it and reports the output.

### Step 5: Boundary probes (MANDATORY once T5 lands)

- `pnpm check:boundaries` must pass. It proves that a DOM API in kernel source still fails typecheck, that `Math.random()` still fails lint, and that every fixture `spec` reference resolves.
- If the script does not exist yet, write "N/A: T5 pending" in `openspec/changes/<change>/reports/YYYY-MM-DD-boundary-probes.md`. Do not invent an alternative check.

### Step 6: Adversarial review (MANDATORY)

- `spec-driven-dev` launches `adversarial-reviewer` with the commit range and the change name.
- Findings are blocking until they are fixed or explicitly accepted by the user, with the acceptance recorded in `reports/YYYY-MM-DD-adversarial-review.md`.
- The agent under review never reviews itself.

### Step 7: Manual playtest (MANDATORY when the change is playable)

- A headless simulated fight or a scripted state transition run, executed by the agent, with the command and its output in `reports/YYYY-MM-DD-manual-playtest.md`.
- Never delegate this to the user. If the change needs a human at the keyboard, that is a design defect reported in the same change.
- Playwright E2E is mandatory only when `packages/view/**` changes, and only after that package exists.

### Step 8: Update technical documentation (MANDATORY)

- Update the docs the change invalidates: ADRs, `README` setup steps, and `AGENTS.md` only if a rule changed.
- Do not edit `openspec/specs/**` here. Canonical specs are produced from the change's deltas at archive time; editing them during implementation invites the later sync to overwrite or duplicate them.
- Add an ADR when the change makes a decision that constrains future work. ADR format: `docs/adr/ADR-NNN-<slug>.md`, status, context, decision, alternatives, consequences, follow-up tasks.

## 3. Report location and naming

Reports live in `openspec/changes/<change>/reports/`, not in `openspec/specs/`. Naming: `YYYY-MM-DD-<step-slug>.md`.

| Step | Report slug          |
| ---- | -------------------- |
| 2    | `failing-tests`      |
| 3    | `test-review`        |
| 4    | `verify`             |
| 5    | `boundary-probes`    |
| 6    | `adversarial-review` |
| 7    | `manual-playtest`    |
| 9    | `archive`            |

## 4. Marking tasks complete

A task may be marked `[x]` only when:

1. Its code, spec delta, and fixtures exist.
2. Its gate run passed, with the report file present.
3. Any review findings against it are fixed or recorded as accepted.
4. Its documentation update is done.

Marking a task complete without these is a defect that the reviewer must report.

## 5. Verification checklist for `tasks.md`

- [ ] Step 0 (feature branch) is first.
- [ ] Fixture-first step is present.
- [ ] Step 4 requires two consecutive `pnpm verify` runs and a report.
- [ ] Boundary-probe step is present or marked N/A with a reason.
- [ ] Adversarial-review step is present.
- [ ] Manual playtest step is present or marked N/A with a reason.
- [ ] Documentation step is present.
- [ ] Report paths follow `openspec/changes/<change>/reports/`.
- [ ] No step references curl, a database, or a running server.
