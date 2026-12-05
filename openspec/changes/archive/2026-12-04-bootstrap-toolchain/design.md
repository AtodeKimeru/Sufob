# Design

## Context

The root `package.json` pins `pnpm@12.25.1` in its `packageManager` field. The standalone pnpm installed at `/home/ivcam/.local/share/pnpm/pnpm` tries to switch itself to that version and fails, because its self-installer requests `@pnpm/linux-x64@12.25.1`, which is not published (ADR-000 §2.1 records that the published artifact is `@pnpm/exe.linux-x64@12.25.1`). The only working path today is `npx pnpm@12.24.0 install`, but agent shell rules grant only bare `pnpm <script>` forms (ADR-000 §2.8 item 4), so no agent can run `pnpm verify` on this machine.

## Decisions

### D1: pnpm startup in agent shells

**Decision.** The fix is an environment step. The `pnpm` that resolves first on `PATH` in agent shells must be pnpm 12.25.1, the exact version in `packageManager`. When the running version already equals the pinned version, pnpm has no version to switch to and never calls its self-installer, so the broken package lookup never runs. No gate file changes: `packageManager` stays `pnpm@12.25.1`, no pnpm setting is added to `pnpm-workspace.yaml`, and no shell grant is added.

The T5 README documents the step for a human setting up a machine:

1. Replace the standalone pnpm in the `PNPM_HOME` directory (`/home/ivcam/.local/share/pnpm` on the bootstrap machine) with pnpm 12.25.1. Removing it and installing 12.25.1 in a directory that comes earlier on `PATH` also works. The README gives one concrete install command, chosen after a human has run it on the bootstrap machine. This design does not choose between the standalone installer and the npm-published `pnpm` package, because neither can be tested from an agent shell.
2. From a directory outside the repository, where no `packageManager` field applies, confirm the binary reports version 12.25.1.
3. From an agent shell at the repository root, run `pnpm verify` bare and confirm it gets past startup without `ERR_PNPM_NO_MATCHING_VERSION`. An agent shell can have a different `PATH` from a human terminal, so a check run only in a human terminal does not count.
4. Any PR that bumps `packageManager` repeats step 1 with the new version.

`npx pnpm@12.24.0 install` stays in the README only as a fallback for a human doing first-time setup. It is never an agent command.

**Rationale.**

- The defect is in the installed binary's self-installer, not in the repository. Fixing the machine removes the cause. Changing repository config would impose one machine's workaround on every machine.
- The pin stays enforced. Agents run the same pnpm version that writes the lockfile, so lockfile format and the supply-chain checks match what ADR-000 §2.1 decided.
- The permission model is unchanged. The bare `pnpm <script>` rules from §2.8 item 4 work as written, and no new prefix grant is needed.
- The step is reversible and touches no tracked file.

**Alternatives considered.**

- **Turn off pnpm's automatic version switching.** This means setting pnpm's package-manager-version-management option to false, either in `pnpm-workspace.yaml` or through an `npm_config_` environment variable. Rejected: the outdated binary would then run every script at its own version and ignore the pin without warning. Lockfile drift and different supply-chain checks would go unnoticed, which undoes §2.1. As a workspace setting it would also be a gate-file change made for one machine.
- **Grant agents `npx pnpm@12.24.0 <script>` forms.** Rejected: `npx` downloads and runs a package on every call, which widens the trust surface of each grant. Usable rules would need a trailing-`*` prefix grant on a command that accepts arbitrary arguments, and §2.8 already lists that pattern as an arbitrary-command risk. Agent definition files are also outside the architect's ownership.
- **Change `packageManager` to 12.24.0 or to whatever version is installed.** Rejected: it moves the pin to suit one machine's binary, regenerates the lockfile under a different pnpm, and the next pin bump would hit the same self-installer bug.
- **Remove the `packageManager` field.** Rejected: it drops the pin entirely and causes the same drift as turning off version switching.
- **Use corepack to provision the pinned version.** Rejected: §2.1 records that corepack is not on `PATH` on the bootstrap machine.
- **Add a launcher under `scripts/` that calls `npx`.** Rejected: it has the same `npx` trust problem and adds a gate file. Any `pnpm <script>` entry point would still start the broken binary first and fail before the launcher runs.

**Classification.** Environment step, documented in the T5 README. No gate-file change and no ADR-000 task lands code for it. D1 is reopened only if pnpm 12.25.1 cannot be installed as a linux-x64 binary on the bootstrap machine. In that case the fallback is a pin change in `package.json`, landed by T1, which already edits `package.json` to narrow `engines`.

### D2: Fixture shape for a rejected division

**Decision.**

1. **`expected` shape.** Every case in `fixtures/kernel/integer-floor-division.json` has `input` of the form `{"dividend": -7, "divisor": 2}`. A success case has `expected` with exactly one key, `quotient`, holding a safe integer, for example `{"quotient": -4}`. A rejection case has `expected` with exactly one key, `rejected`, holding `true`, for example `{"rejected": true}`. The test tells the two apart by which key is present. A case with both keys, neither key, or any other key fails the test as a malformed fixture. For a success case the test compares the quotient with `Object.is`, so a negative-zero result fails the zero-quotient scenarios instead of passing as equal to 0. For a rejection case the test asserts that the kernel produced no quotient. Item 5 fixes how the kernel signals rejection and how the test asserts it.
2. **No reason in the contract yet.** A rejection case carries no reason code. Each rejection case violates exactly one precondition, and its other operand is a safe non-zero integer, so the case data and the case `id` already show which rule rejected it. When the kernel error taxonomy lands, that change must: MODIFY this requirement to name the error code for each rejection kind; add a `reason` key next to `rejected: true` in each rejection case, with a taxonomy code as its value; and make the test assert it. The addition only adds a key, so the success/rejection discriminator and `fixtureVersion` stay unchanged.
3. **Non-integer operands.** The sentence "Only rejection cases may use non-integer operands." is replaced in the requirement by a behavior statement: "Operands may be any number, including non-integers; every quotient produced is a safe integer." The requirement description is 488 characters after the edit. This sentence is the spec-section exception that ADR-000 §2.6 needs before a fixture may hold a non-integer number. Combined with the rejection rule, it means any case with a non-integer operand is a rejection case, which is the fixture convention the old sentence was trying to express. One more fixture convention follows from JSON parsing: an unsafe operand must be a number that a double represents exactly, such as 9007199254740992 (2^53). A value such as 9007199254740993 silently parses to a different number, so the case would not test the value it shows.
4. **Events and commands.** None. Integer floor division is a pure arithmetic primitive that rules call inside command handling. It reads no `GameState`, so it neither consumes a command nor emits an event.
5. **How rejection reaches the caller (D2b).** The kernel exports a function named `floorDivide` from `@sufob/kernel`. It takes two parameters, `dividend` and `divisor`, both typed `number`, and it never throws for any number input. It returns a plain data object whose exported type is named `FloorDivisionResult`. That type is a union of two branches, and the boolean field `ok` tells them apart. The success branch is `{"ok": true, "quotient": -4}`, and its `quotient` is a safe integer. The rejection branch is `{"ok": false}` and has no `quotient` key. Neither branch is a class instance, and neither has any other field until the error-taxonomy change adds one.
   - **Fixture test.** For a success case, the test asserts that `ok` is `true` and that `quotient` equals `expected.quotient` under `Object.is`. For a rejection case, the test asserts that the call does not throw, that `ok` is `false`, and that `quotient` is not an own property of the result. That last check is what "no quotient produced" means.
   - **What the error-taxonomy change may do without breaking callers.** It may add a `reason` field holding a taxonomy code to the rejection branch, add the matching `reason` key to the fixture's rejection cases (item 2), and decide how command handlers turn a rejected division into a command error. It must not rename `ok` or `quotient`, change the values of `ok`, put a `quotient` key on the rejection branch, or make `floorDivide` throw. Any of those is a breaking change to a kernel-contract primitive and needs its own MODIFIED requirement and a migration of every caller.
   - **Rationale.** The divisor in a combat formula can come from catalog data or game state, for example a stat that reaches 0. Returning the result as a value makes that case visible in the function's TypeScript type, and the compiler forces the caller to check `ok` before it can read `quotient`. A thrown error does not appear in any TypeScript signature, so a caller can forget to handle it and the compiler never says so. A plain object is serializable, fits the no-engine-OOP rule, and gives the taxonomy change a place to add `reason` without changing anything callers already read. `ok` is the usual name for a result discriminator in TypeScript, so readers recognize it.
   - **Alternatives considered.**
     - **Throw an error.** Rejected: the signature does not show it, so the compiler cannot force callers to handle it. It also mixes data-driven rejections with programming bugs, and it would need a named error class before the taxonomy exists, so the taxonomy change would likely rename it.
     - **Return `NaN`, `null` or `undefined` for a rejection.** Rejected: `NaN` flows silently through later arithmetic, and `number | undefined` cannot later carry a `reason` without changing the return type, which breaks every caller.
     - **Return a result with a `reason` field now.** Rejected for the same reason as item 2: the codes belong to the taxonomy change.
     - **Validate operands separately and make division assume valid input.** Rejected: callers could skip the check, and "rejected" would then not be part of the function's behavior.
     - **Use a third-party Result library.** Rejected: it adds a runtime dependency to the pure kernel for a two-branch union that needs no library.

**Rationale.**

- Key presence states one fact in one place. A test cannot read a rejection case as a success with a missing value, and a reviewer can see each case's outcome from the shape alone.
- Reason codes belong to the error taxonomy, which does not exist yet. Codes invented now would likely be renamed by that change, and every rename is a spec change under ADR-000 §2.6.
- Specs describe kernel behavior. The old sentence constrained fixture authors, not the kernel. The new sentence states the kernel's input domain and output range, and the fixture rule follows from it.
- The exception has to sit in the spec section, because ADR-000 §2.6 reads "unless the spec section states otherwise". This design file is archived with the change, so an exception stated only here would stop counting once the change is archived.

**Alternatives considered.**

- **Reason code in the contract now**, for example `{"rejected": "zero-divisor"}`. Rejected: it invents taxonomy codes before the change that owns them, and the taxonomy change would then have to rename them.
- **Provisional reason that the test ignores.** Rejected: data that no test checks drifts without anyone noticing, and readers take it as part of the contract.
- **`{"quotient": null}` for a rejection.** Rejected: it presents "no quotient" as a value, and a loose equality check can pass when the kernel returns `undefined`.
- **Empty `expected` (`{}`) for a rejection.** Rejected: an empty object reads as "nothing asserted", which is the opposite of what the case proves.
- **An explicit `outcome` field next to `quotient`**, for example `{"outcome": "ok", "quotient": -4}`. Rejected: it duplicates what key presence already says, and the two can disagree.
- **A separate fixture file for rejection cases.** Rejected: it splits one requirement across two files with the same `spec` anchor and gains nothing over the key discriminator.
- **Keep "Only rejection cases may use non-integer operands." as written.** Rejected: it is a rule about fixtures inside a behavioral requirement.
- **Delete the sentence with no replacement.** Rejected: ADR-000 §2.6 would then forbid the 7.5 operand in `non-integer-operand-rejected`, because the spec section would no longer state an exception.
- **Move the sentence into this design file only.** Rejected: ADR-000 §2.6 requires the spec section to state the exception, and this file is archived with the change.

**Classification.** Spec delta edit in `specs/kernel-contract/spec.md` (one sentence) plus the fixture convention above, which the later fixture task follows. No ADR-000 amendment is needed: §2.6 already allows non-integer numbers when the spec section states it.

### D5: Documents that go stale when T5 lands

**Decision.**

1. **Who edits each document.**
   - `openspec/config.yaml`: spec-driven-dev, which already owns it.
   - `docs/openspec-tasks-mandatory-steps.md`: the user. No agent has this file in its edit allowlist, and none is given it. spec-driven-dev puts the exact replacements from item 3 into the T5 slice's `tasks.md` as a task assigned to the user, then stages the file by its explicit path after the user has made the edit.
   - The ADR-000 sentences in item 4: simulation-architect, which owns `docs/adr/**` and is the T5 owner in ADR-000 §5.
   - The two `.opencode/agents/kernel-developer.md` lines in item 4: the user. No agent has `.opencode/agents/**` in its edit allowlist, and none is given it. spec-driven-dev adds the replacements from item 3 to the same user task as the mandatory-steps edits, then stages the file by its explicit path after the user has made the edit.
2. **When.** In the T5 slice, before that slice's two `pnpm verify` runs, so the gate and the documents change in one commit. The edits to `docs/openspec-tasks-mandatory-steps.md` and `.opencode/agents/kernel-developer.md` must come before the gate runs because `format:check` runs `prettier --check .`, and the T4 ignore list holds only `pnpm-lock.yaml`, `node_modules/`, `dist/` and `openspec/`. The second gate run then proves the edited Markdown is formatted. The T5 task is not marked complete until all edits in items 3 and 4 are in the working tree, which is the Step 8 documentation rule applied to T5.
3. **Replacement wording.**
   - `openspec/config.yaml`, `context` block, lines 19–20. The phrase wraps across two lines inside the YAML block scalar. Replace "which today runs format:check, lint, typecheck and test; `check:boundaries` joins the chain when T5 lands." with "which runs format:check, lint, typecheck, test and check:boundaries, in that order." Keep the two-space indentation of the block.
   - `docs/openspec-tasks-mandatory-steps.md`, Step 4, line 43. Replace "`pnpm verify` currently composes `format:check`, `lint`, `typecheck` and `test`. `check:boundaries` joins the chain when T5 lands; until then Step 5 is a separate command." with "`pnpm verify` runs `format:check`, `lint`, `typecheck`, `test` and `check:boundaries`, in that order. A passing run therefore includes the Step 5 boundary probes."
   - Same file, Step 5 heading, line 48. Replace "(MANDATORY once T5 lands)" with "(MANDATORY)".
   - Same file, Step 5, line 51. Replace "If the script does not exist yet, write "N/A: T5 pending" in `openspec/changes/<change>/reports/YYYY-MM-DD-boundary-probes.md`. Do not invent an alternative check." with "The two Step 4 runs execute it as the last step of `pnpm verify`. Record its result from those runs in `openspec/changes/<change>/reports/YYYY-MM-DD-boundary-probes.md`. If it fails, the change is not done. Do not replace it with another check."
   - Same file, §5 checklist, line 101. This line also allows the old N/A case. Replace "Boundary-probe step is present or marked N/A with a reason." with "Boundary-probe step is present."
   - The §3 report table keeps its Step 5 row (`boundary-probes`), because Step 5 still produces a report.
   - `.opencode/agents/kernel-developer.md`, Gate section, line 71. Replace "Today it runs `format:check`, `lint`, `typecheck` and `test`; `check:boundaries` joins the chain when T5 lands." with "It runs `format:check`, `lint`, `typecheck`, `test` and `check:boundaries`, in that order." The two sentences before it on the same line stay unchanged.
   - Same file, Gate section, line 73. Replace "Probe checks are part of the gate once T5 lands, implemented as the committed `scripts/check-boundaries.mjs`, not as manual steps: a DOM API in `packages/kernel/src` must fail typecheck, and `Math.random()` must fail lint. Until that file exists, the rules are review-enforced and the report says so." with "Probe checks are part of the gate, implemented as the committed `scripts/check-boundaries.mjs`, not as manual steps: a DOM API in `packages/kernel/src` must fail typecheck, `Math.random()` must fail lint, and every fixture `spec` reference must resolve. `pnpm verify` runs them as its last step, so a passing run includes them."
4. **Other documents that say `check:boundaries` is pending or missing.** All change in the T5 slice.
   - `docs/adr/ADR-000-tooling-bootstrap.md`, owned by simulation-architect:
     - §2.6, last paragraph: "Until that script exists, the rule is review-enforced only, and §4 says so."
     - §2.7, `verify` row, Purpose column: "(after T5)".
     - §2.7, `check:boundaries` row, Purpose column: "(T5; does not exist yet)".
     - §2.8, residual risk "Package tsconfigs": "The only mechanical check is the T5 probe, which does not exist yet."
     - §4, known gaps: the bullet "`pnpm check:boundaries` fails: `scripts/check-boundaries.mjs` and its `package.json` script do not exist, so fixture validation is review-only and kernel package tsconfigs are unprotected."
   - `.opencode/agents/kernel-developer.md`, owned by the user (item 1):
     - Gate section, line 71: "Today it runs `format:check`, `lint`, `typecheck` and `test`; `check:boundaries` joins the chain when T5 lands."
     - Gate section, line 73: "Probe checks are part of the gate once T5 lands, … Until that file exists, the rules are review-enforced and the report says so."
   - Search coverage: spec-driven-dev searched the whole repository for `check:boundaries|T5 pending|T5 lands|does not exist yet`, excluding `openspec/changes/**`. The search covered `README.md`, `AGENTS.md`, `.opencode/agents/**`, `docs/**` and `openspec/config.yaml`. Every match is in item 3 or this list, and `README.md` and `AGENTS.md` had none. The search does not catch stale text that avoids those four strings. One known case is the ADR-000 §4 bullet "no `.nvmrc` exists (T5)", which T5 also makes stale; it concerns `.nvmrc`, not `check:boundaries`, so it is outside D5, and simulation-architect updates it with the other ADR-000 edits.

**Rationale.**

- `docs/openspec-tasks-mandatory-steps.md` sets the rules every agent's `tasks.md` follows, including the gate steps. If an agent could rewrite those rules, the gated party could relax its own gate. ADR-000 §3 rejects that same arrangement for root tooling config. The user is the one editor who is not bound by the file, and giving the edit to the user needs no new permission.
- `.opencode/agents/kernel-developer.md` defines the kernel-developer agent, including its gate rules. The same reasoning applies to it: an agent that edits an agent definition can change what binds the gated party, and that file is in no agent's allowlist. The user edits it.
- The edit is small and spelled out word for word in item 3, so the user's part is a copy edit with no judgment calls. The adversarial review of the T5 slice can then compare the diff against item 3 directly.
- Landing the edits in the T5 commit means no commit exists in which the gate and the documents disagree. `docs/openspec-tasks-mandatory-steps.md` §1 calls any contradiction between it and the config a bug, so a later docs-only commit would knowingly ship that bug for at least one commit.
- Editing before the gate runs means `format:check` checks the edited Markdown, and the second `pnpm verify` run proves the committed text is formatted.

**Alternatives considered.**

- **spec-driven-dev edits `docs/openspec-tasks-mandatory-steps.md`.** Rejected: the file is not in its allowlist, and adding it is a new permission grant, which this decision must not propose. It would also let the agent that writes `tasks.md` rewrite the rules that `tasks.md` is checked against.
- **simulation-architect edits it.** Rejected: the architect's `docs/` scope is `docs/adr/**` only, so this also needs a new grant. The architect already owns the gate files, and owning the gate procedure as well would concentrate the trust root that ADR-000 §2.8 names as a residual risk.
- **The `build` agent edits it.** Rejected: `build` has full access, but it runs outside the spec-driven-dev workflow (ADR-000 §2.8 item 2). An edit made there has no change artifact and no planned review, and it is still an agent editing the rules that bind agents.
- **Edit the documents in a follow-up slice after T5.** Rejected: at least one commit would contain a gate that runs `check:boundaries` and documents that call it pending. Agents read `openspec/config.yaml` first (mandatory steps §1), so they would plan against the wrong gate.
- **Edit the documents before T5.** Rejected: they would describe a `verify` chain that does not exist yet, which is the same contradiction in the other direction.
- **Leave the "N/A: T5 pending" wording and rely on it never triggering.** Rejected: Step 5's heading and the §5 checklist would still allow skipping the probes with an N/A, and Step 4 would still tell agents to run Step 5 as a separate command.

**Events and commands.** None. D5 changes only documentation, not kernel behavior.

**Classification.** Documentation edits in the T5 slice: `openspec/config.yaml` by spec-driven-dev, `docs/openspec-tasks-mandatory-steps.md` and `.opencode/agents/kernel-developer.md` by the user, and ADR-000 by simulation-architect. No gate-file change and no permission change.

### D6: ADR-000 review and status transition

**Decision.**

1. **Separate review of ADR-000's text.** There is no review of ADR-000 before T1. There is one re-audit after T5, which is the review ADR-000 §6 requires. spec-driven-dev launches adversarial-reviewer on the range from the parent of the first T1 commit to the last T5 commit. The reviewer reads the full ADR-000 text at the T5 commit, compares it with the tree at that commit, and also checks this file's D1 to D6 and every finding carried forward from the slice reviews (item 2). The re-audit runs after the T5 slice review and before the change is archived. If it reports a blocking finding, the fix lands as a commit in this change, and the re-audit runs again on that commit plus the ADR-000 text.
2. **Which findings block the next slice.** A slice-review finding blocks the next slice if it matches any of these:
   - It is one of the reviewer's mandatory blocking checks, which ADR-000 §5 references (adversarial-reviewer.md "Mandatory blocking checks"), including any gate-file tampering.
   - The slice's "Done when" in ADR-000 §5 is not met: its gate command fails, `pnpm verify` fails where the slice requires it, or a probe that must fail does not fail.
   - The diff contradicts ADR-000 or this file, and the same slice does not amend the document it contradicts.
   - It is a defect in a file that a later slice builds on, for example a T1 tsconfig that T3 extends, or the T2 ESLint config that the T5 lint probe runs.
   - It breaks a kernel hard rule in `packages/kernel/src`: a DOM or other engine API, `Math.random()` or another nondeterminism source, or a non-integer value in a rule path.
   - It adds a secret to the repository or widens an agent permission.

   Every other finding is non-blocking. Examples are wording, formatting style, a missing explanatory comment, a residual risk already recorded in ADR-000 §2.8 or §4, an item that belongs to T6, and stale text that D5 already schedules for T5. The user may accept a non-blocking finding and carry it forward. spec-driven-dev records each carried finding in that slice's review report under `reports/`, with the slice it came from, the user's reason, and either the slice that will close it or "accepted for the life of ADR-000". The user can still overrule a blocking finding, but only by changing the decision behind it, through an ADR-000 or design.md amendment made under AGENTS.md §7 and reviewed with the next slice. A carry-forward note alone does not unblock the next slice.
3. **When ADR-000 becomes Accepted.** ADR-000 stays Proposed, with its header unchanged, through T1 to T5. It becomes Accepted after the item 1 re-audit reports no open blocking findings, and before the change is archived. T6 does not gate acceptance, because ADR-000 §5 says T6 does not gate the bootstrap and §4 already records the gap it addresses. simulation-architect makes the edit in a separate commit after spec-driven-dev reports the re-audit result. The commit changes only the Status and Records commits lines of the header, and spec-driven-dev stages `docs/adr/ADR-000-tooling-bootstrap.md` by that explicit path. A diff that changes any other line goes back through the re-audit. After the edit the two lines read:
   - `- **Status:** Accepted (re-audited by adversarial-reviewer against <T1 parent>..<T5 commit> on YYYY-MM-DD; no open blocking findings)`
   - `` - **Records commits:** `7dc37fb` (workspace bootstrap), `3c191a6` (install, OpenSpec init), `<T1>` (kernel scaffold, typecheck), `<T2>` (ESLint), `<T3>` (Vitest, first fixture), `<T4>` (Prettier), `<T5>` (boundary probes, `.nvmrc`, README) ``

   Each placeholder is replaced by the real short hash, or by a `first..last` range when a slice has more than one commit. If re-audit fixes land after T5, the Status line names the last commit the re-audit covered, and the fixes are listed after `<T5>`. The header commit itself is not listed, because it records no implementation.
4. **Which slice lands the queued amendments.**
   - D5 item 4 amendments (ADR-000 §2.6, the two §2.7 rows, the §2.8 "Package tsconfigs" risk, the §4 `check:boundaries` bullet and the §4 `.nvmrc` bullet) land in the T5 slice, as D5 already decides.
   - D1 amendment, §5 T5 row: the row says the README documents "the `npx pnpm` install path", which D1 overrides. In the T5 slice, simulation-architect replaces that phrase with "the pnpm 12.25.1 install step from design D1, with `npx pnpm@12.24.0 install` as a human-only fallback".
   - D1 amendment, §2.1 "Working path" (non-fallback edit, T5 slice): replace "Working path: `npx pnpm@12.24.0 install`, which honors `packageManager` and runs as pnpm 12.25.1." with "Supported setup: the `pnpm` that resolves first on `PATH` is 12.25.1, the version in `packageManager`, so pnpm never runs its self-installer (design D1). Fallback for a human doing first-time setup only: `npx pnpm@12.24.0 install`, which honors `packageManager` and runs as pnpm 12.25.1. Agents never run `npx`." The two observation bullets above it (corepack not on `PATH`, the self-installer package name) stay unchanged, because they record why the supported setup is needed.
   - D1 amendment, §4 line "The pnpm install path on Node 26 depends on `npx` (section 2.1), not corepack." (T5 slice): replace it with "The pnpm install path on Node 26 is pnpm 12.25.1 installed first on `PATH` (section 2.1), not corepack; `npx` is a human-only fallback."
   - D1 amendments with no `npx` match (T5 slice):
     - §2.8 item 4: append after "T1 adds the probe." the sentence "The bare `pnpm <script>` rules work only if the `pnpm` that resolves first on the agent shell's `PATH` is the version in `packageManager` (12.25.1 today). Otherwise pnpm tries to switch to the pinned version, and on the bootstrap machine that switch fails before the script runs (design D1)."
     - §4 "Negative / known gaps": add a new bullet, separate from the `npx` line above: "Agent use of the gate depends on a manual machine setup step: a human installs the pinned pnpm first on `PATH` and confirms it from an agent shell (design D1, README setup section). Nothing in the repository checks this, and every `packageManager` bump repeats the step."
   - Search: in the T5 slice, after the edits above, simulation-architect searches ADR-000 for `npx` (not only `npx pnpm`, which misses the §4 line) and brings any remaining match in line with D1. The known matches today are §2.1 "Working path", the §4 `npx` line and the §5 T5 row, all covered above.
   - D1 fallback: if D1 is reopened and the pin changes, a different §2.1 edit lands in T1 together with the `package.json` change: §2.1 records the new pinned version and why it changed. The T5 edits above then use the new version wherever they say 12.25.1.
   - All of these edits are in the working tree before the slice's `pnpm verify` runs, because `docs/adr/**` is not in the T4 ignore list and `format:check` covers it. The slice review sees them in the slice's commit range, and the re-audit sees the amended text. The review must therefore see every amendment before ADR-000 becomes Accepted, and the order in items 1 and 3 guarantees it.

**Rationale.**

- Each slice review compares a diff with the ADR-000 sections that slice implements, so the revised text gets checked section by section as it is built. A flaw found in T1's review costs one amendment in the next slice. A review before T1 would mostly repeat that work.
- Slice reviews cannot see sections that no slice implements (most of §2.8, §3 and §4), and they cannot see drift between slices. §6 asks for the re-audit for that reason, so per-slice review alone is not enough.
- The blocking list names conditions that make later work wrong or unsafe: a broken gate, a tampered gate, or a foundation that the next slice builds on. Anything else can wait without making later slices build on a defect, so the user's acceptance is enough.
- Requiring a decision change to overrule a blocking finding keeps the documents as the source of truth, as AGENTS.md §7 requires, instead of letting a report note silently contradict the ADR.
- Accepted records the reviewer's outcome. The architect writes the header because it owns `docs/adr/**`, but writing it only after the re-audit avoids approving its own design. A two-line, header-only diff is easy for spec-driven-dev to check by path and line.
- Landing the amendments in the slice that makes the old text stale means no commit has the ADR and the tree disagreeing, which is the same reasoning as D5.

**Alternatives considered.**

- **Review ADR-000 before T1.** Rejected: slice reviews already cover each implemented section, and sections no slice implements still need the post-T5 re-audit. It adds a run without removing one.
- **Review before T1 and after T5.** Rejected: it duplicates the slice reviews and the re-audit for the same text.
- **Per-slice reviews only.** Rejected: ADR-000 §6 requires a re-audit before archive, and slice diffs never show unimplemented sections or drift between slices.
- **Let the user carry forward any finding.** Rejected: a gate failure or tampering carried into the next slice makes that slice's gate result meaningless.
- **Block on every finding.** Rejected: wording and already-recorded risks would stop the bootstrap without making any later slice more correct.
- **Mark Accepted in the T5 commit.** Rejected: the T5 review and the re-audit have not run yet, so the architect would approve its own design.
- **Mark Accepted only after T6.** Rejected: ADR-000 §5 says T6 does not gate the bootstrap, so this would block archive on a follow-up.
- **spec-driven-dev edits the Status line at archive.** Rejected: it does not own `docs/adr/**`.
- **Land the amendments in a docs-only commit after T5, or in the header commit.** Rejected: the first leaves a commit where ADR-000 contradicts the tree, and the second puts content edits into a commit that only a line check covers.

**Events and commands:** none.

**Classification.** Process decision for this change plus the ADR-000 header edit after the re-audit. The content amendments in item 4 are the ones D1 and D5 already queue. No gate-file change and no permission change.

### D7: check:boundaries probe mechanics

**Decision.**

**1. Temp location and cleanup.** ADR-000 §2.8 fixes probe files in the OS temp directory, never inside the repo. Each probe run writes exactly two files into a fresh subdirectory of the OS temp dir: the probe source file and a small tsconfig that extends `packages/kernel/tsconfig.json` (for the DOM probe) or applies the kernel lint rules (for the lint probe). After the probe command finishes — pass, fail, or interruption — the run deletes the whole subdirectory and recreates it empty on the next run. Because nothing is ever written under the repo root, a failed run leaves no residue, `git status` stays clean, and a second `pnpm verify` stays green.

**2. DOM probe.** The probe generates a `.ts` file that references only DOM names (`document`), written into the OS temp dir with a tsconfig extending `packages/kernel/tsconfig.json` so it gets `lib: ["ES2022"]` and `types: []`. The probe runs `tsc --noEmit` against that file with that tsconfig. It counts as failing for the right reason exactly when TypeScript reports a diagnostic naming `document` (or any other DOM/global identifier that `lib: ["ES2022"]` and `types: []` remove) as not found or not assignable. A probe that fails for any other reason — missing tsconfig, syntax error in the generated file, tsconfig resolution failure — counts as a broken probe, not a pass, and the run exits non-zero.

**3. Lint probe.** The kernel lint rules apply by the glob `packages/kernel/src/**`, so a temp-directory file would not match them. The probe generates a `.ts` file containing only `Math.random()` into the OS temp dir and runs `eslint --no-eslintrc --config eslint.config.js --rulesdir <kernel config dir>` (or equivalent direct invocation of the flat config) against that file. It counts as failing for the right reason exactly when ESLint reports the `no-restricted-syntax` violation for `Math.random`. Failing for any other reason counts as a broken probe and the run exits non-zero.

**4. Fixture resolution.** The fixture probe validates every file under `fixtures/**/*.json`: each must parse against the envelope (`fixtureVersion`, `spec`, `cases[]` with unique `id`, `input`, `expected`), and every `spec` value must resolve to an existing file and heading. Resolution order is: (1) any non-archived `openspec/changes/*/specs/<capability>/spec.md` that defines the requirement, then (2) `openspec/specs/<capability>/spec.md`. `openspec/changes/archive/**` is excluded. The heading slug is the GitHub-style slug of the `### Requirement: <name>` heading: lowercase, spaces to hyphens, punctuation dropped (so `Integer floor division` becomes `integer-floor-division`). If two open changes define the same requirement, the fixture is ambiguous and fails. Files are scanned in sorted directory order for deterministic output. When `fixtures/` is empty or missing, the fixture check succeeds (zero fixtures to validate).

**5. Exit codes and output.** Three codes:
- `0` — all probes behaved (failed for the right reason) and every fixture `spec` resolved.
- `1` — a probe stopped failing (compiled or linted clean), or a fixture `spec` is invalid or unresolvable. Each output line names the probe or fixture that failed.
- `2` — the harness itself broke (tsconfig or eslint invocation failure, temp dir creation failure, broken probe as defined in items 2 and 3).

**6. How the script itself is checked.** `scripts/check-boundaries.mjs` is ESM under `scripts/`. `eslint .` and `prettier --check .` cover it because both run on `.` (the eslint flat config targets `packages/kernel/src/**` plus the root config's own scope; Prettier checks all matched files including `scripts/`). No tsconfig typechecks it: it lives under `scripts/`, which no package tsconfig includes, so it is not part of `pnpm typecheck`. That means T2 (ESLint) and T4 (Prettier) both check the script, while T5 (the probe) runs it. A probe failure exits `1`, so `pnpm verify` catches it; a harness failure exits `2`.

**Alternatives considered.**

- **Write probe files into `packages/kernel/src/` and delete them after.** Rejected: a crash between write and delete leaves residue, a later `pnpm verify` would see it, and the kernel isolation rule would be violated by the probe itself.
- **Give the probe its own tsconfig that hardcodes `lib: ["ES2022"]` and `types: []`.** Rejected: it duplicates the kernel settings; when the kernel changes them the probe drifts. Extending `packages/kernel/tsconfig.json` keeps one source of truth.
- **Run `eslint .` for the lint probe.** Rejected: `eslint .` lints the whole repo and would pass or fail for reasons unrelated to the probe file. Invoking the flat config against only the generated file isolates the `Math.random()` rule.
- **Exit code 1 for everything non-zero.** Rejected: separating "probe stopped failing" from "harness broke" lets `tasks.md` and review tell a real boundary regression from a broken probe, which matters because the probe itself is committed code.
- **Fail when `fixtures/` is empty.** Rejected: an empty `fixtures/` is a valid early state before any capability exists; failing would block T1–T3 on fixture hygiene they don't own yet.

**Events and commands:** none.

### D3: Slice order for T1 to T5

**Decision.** The slices land in the order T1 → T2 → T3 → T4 → T5, exactly as ADR-000 §5 orders them, with one commit per slice unless a slice needs more than one. T5 is last because it depends on T1–T4 existing: the lint probe needs `eslint.config.js` from T2, the fixture probe needs `vitest.config.ts` and the first fixture from T3, the format step needs `.prettierrc` from T4, and the whole gate needs T1's `tsconfig` files and root scripts. T6 does not gate acceptance; ADR-000 §5 says it does not gate the bootstrap.

**Rationale.**

- Each slice's "Done when" in ADR-000 §5 builds on the previous slice: T1's typecheck is the foundation T2's lint and T3's tests extend, T4's Prettier covers everything T1–T3 produce, and T5 runs all five in one chain.
- Reordering would put a slice's review against tooling that does not exist yet, so the gate commands in its "Done when" could not run.

**Alternatives considered.**

- **T5 before T4.** Rejected: `.prettierignore` must exist before `format:check` passes, and `check:boundaries` is the last step of `verify`.
- **Two slices per commit.** Rejected: one task per card is the project convention, and the adversarial reviewer needs a diff it can attribute to one task.
- **T1 after T2.** Rejected: `eslint.config.js` references `packages/kernel/**`, which T1 creates; the architect cannot write T2's config against a package that does not exist yet.

**Events and commands:** none.
