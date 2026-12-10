# ADR-000: Tooling Bootstrap

- **Status:** Accepted (re-audited by adversarial-reviewer against `813ae31..0a3270c` on 2026-12-04, ADR text through `c53a0f8`; no open blocking findings)
- **Date:** 2026-12-03
- **Owner:** simulation-architect
- **Records commits:** `7dc37fb` (workspace bootstrap), `3c191a6` (install, OpenSpec init), `21e3565` (kernel scaffold, typecheck), `b851e35` (ESLint), `231fecb` (Vitest, first fixture), `0d8c440` (Prettier), `0a3270c` (boundary probes, `.nvmrc`, README), `ab21199..0fb5339` (re-audit text fixes)
- **Supersedes:** none
- **Related:** ADR-001 renderer (accepted, PixiJS v8), ADR-002 grid projection (accepted, square orthogonal), ADR-003 persistence and desktop packaging (accepted, IndexedDB, browser-only MVP, desktop wrapper deferred)

## 1. Context

SUFOB isolates a deterministic, pure-TypeScript simulation kernel behind a command/event boundary (`docs/prd/_sufob.md`). The persistence mechanism is still open (`docs/prd/scope-mvp.md` §4, items 1–3). Before any kernel code exists, the repository needs a toolchain that:

1. Typechecks and tests the kernel with no DOM, renderer, or React types in scope.
2. Lets the view package be added later without touching kernel tooling.
3. Supports OpenSpec change artifacts (`openspec/**`) as the planning source of truth.
4. Catches determinism hazards (wall-clock time, unseeded randomness) better than prose review alone, and says plainly what it does not catch.

This ADR records the tooling already committed and fixes the conventions the next slices depend on. It does not decide renderer, projection, grid geometry, or persistence.

**Dependency on future specs.** `kernel-contract` starts with a single requirement (integer floor division), added by the `bootstrap-toolchain` change. The `combat-rules`, `world-and-encounters` and `progression` capabilities do not exist yet; each arrives as a delta under `openspec/changes/<change>/specs/`, and archiving moves it to `openspec/specs/<capability>/spec.md`. This ADR fixes interfaces those specs will fill in, so any rule below that cites them is a forward reference, not a claim that they exist today.

## 2. Decision

### 2.1 Runtime and package manager

| Item            | Value                                              | Source                                                                       |
| --------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- |
| Node.js         | `^24.0.0 \|\| >=26.0.0` (`package.json` `engines`) | Intersection of dependency engine ranges; see the note below                 |
| Package manager | `pnpm@12.25.1` (`package.json` `packageManager`)   | Workspace support, strict dependency isolation, lockfile supply-chain checks |
| Module system   | ESM only (`"type": "module"`)                      | No CommonJS in any package                                                   |

The table is the decided state, and `main` matches it.

**Node 25 is excluded on purpose.** `vitest@5.1.2` declares `^22.12.0 || ^24.0.0 || >=26.0.0` (`pnpm-lock.yaml`), so a `>=24.0.0` floor would admit Node 25, which the toolchain rejects. T1 narrowed `engines` (`21e3565`); T5 added `.nvmrc` pinned to 24 (`0a3270c`).

Observed on the bootstrap machine (Node v26.13.0):

- `corepack` is not on `PATH`, so `corepack prepare` cannot be used.
- The pnpm self-installer requests `@pnpm/linux-x64`, which is not a published package name; the real optional dependency is `@pnpm/exe.linux-x64@12.25.1`. The self-install therefore fails.
- Supported setup: the `pnpm` that resolves first on `PATH` is 12.25.1, the version in `packageManager`, so pnpm never runs its self-installer (`bootstrap-toolchain` design D1). Fallback for a human doing first-time setup only: `npx pnpm@12.24.0 install`, which honors `packageManager` and runs as pnpm 12.25.1. Agents never run `npx pnpm`; the only `npx` call in the gate is the lint probe's `npx eslint` (section 4).

### 2.2 Pinned dev dependencies

Resolved versions from `pnpm-lock.yaml`:

| Package                | Range      | Resolved | Note                                                                                                                                     |
| ---------------------- | ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript`           | `~6.0.3`   | 6.0.3    | **Pinned to 6.0.x.** `typescript-eslint@8.74.0` peer range is `<6.1.0`; TypeScript 7 breaks linting. Revisit when the peer range widens. |
| `typescript-eslint`    | `^8.74.0`  | 8.74.0   |                                                                                                                                          |
| `eslint`               | `^10.16.0` | 10.16.0  | Flat config only                                                                                                                         |
| `vitest`               | `^5.1.2`   | 5.1.2    | Single test runner for all packages                                                                                                      |
| `@vitest/coverage-v8`  | `^5.1.2`   | 5.1.2    |                                                                                                                                          |
| `prettier`             | `^3.10.1`  | 3.10.1   |                                                                                                                                          |
| `tsx`                  | `^4.23.15` | 4.23.15  | Running scripts (balance harness, fixture checks) without a build step                                                                   |
| `@types/node`          | `^24.0.0`  | 24.19.4  | Root scripts and tests only; never visible to `packages/kernel/src`                                                                      |
| `@fission-ai/openspec` | `^2.3.0`   | 2.3.0    | OpenSpec CLI, schema `spec-driven`                                                                                                       |

`pnpm-workspace.yaml` also records:

- `allowBuilds: esbuild: true`, the only dependency allowed to run install scripts (needed by `vite` and `tsx`).
- `minimumReleaseAgeExclude: @fission-ai/openspec@2.3.0`, added automatically because 2.3.0 was younger than pnpm's minimum release age. Remove the entry once that release passes the threshold.

### 2.3 Repository layout

```text
packages/kernel/   @sufob/kernel  pure-TS simulation (kernel-developer)
packages/view/     @sufob/view    renderer + React HUD (view-developer), created after ADR-001
content/           versioned JSON catalogs: spells, monsters, items, maps (world-progression-designer)
fixtures/          numeric golden cases: kernel/, combat/, world/, progression/
scripts/           repository tooling, e.g. check-boundaries.mjs
tests/             cross-package tests: determinism, headless balance harness
docs/adr/          architecture decisions (simulation-architect)
openspec/specs/    canonical capabilities: character-creation (present); kernel-contract (present, synced from bootstrap-toolchain); combat-rules, world-and-encounters, progression (planned)
openspec/changes/  active change artifacts, including per-change spec deltas
docs/spikes/       measured spike results (view-developer)
openspec/config.yaml  OpenSpec schema and rules
```

Unit tests for the kernel live in `packages/kernel/test/`. The root `tests/` directory holds only tests that span packages or run full simulated fights.

### 2.4 TypeScript configuration

`tsconfig.base.json` is shared by every package:

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`
- `verbatimModuleSyntax`, `isolatedModules`, `moduleResolution: bundler`, `target: ES2022`
- `composite` and `declaration` so `tsc -b` builds packages through project references
- `types: []` so no ambient `@types/*` package leaks into any package by default

**Emit location.** `composite` and `declaration` produce output, so every package sets `rootDir: "src"`, `outDir: "dist"` and `tsBuildInfoFile: "dist/.tsbuildinfo"`. Without an `outDir`, `tsc -b` writes `.js`, `.d.ts` and `.tsbuildinfo` next to the sources inside `packages/kernel/src/`, which pollutes the pure-TS tree and makes `verify` non-idempotent. `.gitignore` must also ignore `dist/` and `*.tsbuildinfo`.

**Kernel isolation rule.** `packages/kernel/tsconfig.json` must `extends "../../tsconfig.base.json"` and set `"lib": ["ES2022"]`. Both parts matter:

- Omitting `extends` loses `types: []`, so `@types/node` leaks in and `setTimeout`, `Buffer` and `process` typecheck.
- Omitting `lib` lets TypeScript add the DOM library by default (the target-derived default includes DOM), so `window`, `document` and `requestAnimationFrame` typecheck.

Together, `lib: ["ES2022"]` and `types: []` mean any DOM or Node API in `packages/kernel/src` fails `pnpm typecheck`.

**Test projects.** Tests need `node` and `vitest` types, so they cannot share the kernel source project. Each package with tests gets a second project that extends `tsconfig.base.json` directly and overrides the composite settings, because `composite: true` with `noEmit` is a TypeScript configuration error (TS5053) and `rootDir: "src"` rejects files from `test/` (TS6059):

| Project                              | Extends                    | `types`    | `lib`        | `rootDir` | `composite` | `declaration` | `noEmit` | Includes            |
| ------------------------------------ | -------------------------- | ---------- | ------------ | --------- | ----------- | ------------- | -------- | ------------------- |
| `packages/kernel/tsconfig.json`      | `../../tsconfig.base.json` | `[]`       | `["ES2022"]` | `src`     | `true`      | `true`        | `false`  | `src/**`            |
| `packages/kernel/tsconfig.test.json` | `../../tsconfig.base.json` | `["node"]` | `["ES2022"]` | `.`       | `false`     | `false`       | `true`   | `src/**`, `test/**` |

The source project must also set `include: ["src"]` explicitly. Without it, TypeScript sweeps every file under the package directory, including `test/**`, into the emitting project, which then fails with TS6059 against `rootDir: "src"`.

**Root solution and root tests.** Root `tsconfig.json` is a solution file: `files: []`, `composite: false`, references only `packages/kernel`. A composite project with no input files is a configuration error, so the root must not inherit `composite`. Root `tests/**` gets its own `tsconfig.tests.json` extending the base with `types: ["node"]`, `composite: false`, `noEmit: true`, and `include: ["tests"]`; otherwise the balance harness and cross-package tests are never typechecked.

The `typecheck` script therefore runs three passes: `tsc -b` for package sources, `tsc -p packages/kernel/tsconfig.test.json` for package tests, and `tsc -p tsconfig.tests.json` for root tests. Dropping either `-p` pass leaves a test tree unchecked, which is the failure this section exists to prevent.

**Dependency direction.** `packages/view` may reference `packages/kernel`. `packages/kernel` has no project reference to `packages/view` and no runtime dependency on any renderer, React, or DOM package.

**Kernel runtime dependencies.** `@sufob/kernel` starts with zero runtime dependencies. Adding one (for example a schema validator for content loaders) requires an amendment to this ADR before the dependency lands.

### 2.5 Lint rules that enforce kernel boundaries

The ESLint flat config (`eslint.config.js`, task T2) applies these rules to `packages/kernel/src/**`:

| Rule                    | Configuration                                                                                                                                                                                        | Hazard blocked                                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-restricted-syntax`  | `MemberExpression[object.name='Math'][property.name='random']` plus `MemberExpression[object.name='Math'][property.value='random']` for literal computed access (`Math["random"]`, `Math['random']`) | Unseeded randomness is the primary determinism hazard. Randomness comes only from the seeded PRNG defined in the `kernel-contract` capability. |
| `no-restricted-syntax`  | `MemberExpression[object.name='Date'][property.name='now']`, the `property.value='now'` variant, `NewExpression[callee.name='Date']`, `CallExpression[callee.name='Date']`                           | Wall-clock time in rules                                                                                                                       |
| `no-restricted-imports` | `patterns: [{ group: ["node:*", "node:*/*", "fs", "fs/promises", "path", "os", "crypto", "process", "child_process"] }]` and `paths: ["phaser", "pixi.js", "react", "react-dom", "@sufob/view"]`     | Renderer, UI, or platform coupling                                                                                                             |
| `no-restricted-globals` | `setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask`                                                                                                                               | Async or timed state mutation; command handlers mutate synchronously                                                                           |

The `node:*` and `node:*/*` pair is required because `patterns.group` uses gitignore-style matching, where `*` does not cross `/`; `node:*` alone would miss `node:fs/promises`.

**What these rules do not catch.** State this in the config comment; do not let the ADR imply otherwise:

- Non-literal computed access and aliasing: `Math[someVariable]()`, `const { random } = Math`, `Reflect.get(Math, "random")`.
- Timer access through a member expression: `globalThis.setTimeout(...)`, `(0, setTimeout)(...)`.
- `await import("node:" + "fs")`, `process.getBuiltinModule("fs")`, `createRequire`.
- `no-restricted-globals` matches only identifiers that resolve to a declared global. The flat config declares `languageOptions.globals` for the view package, not the kernel, so in the kernel this rule matches nothing; timers there are blocked by typecheck instead.

`setTimeout`, `requestAnimationFrame`, `window`, `document` and `performance` are typecheck errors in the kernel because `lib: ["ES2022"]` and `types: []` remove them. The `no-restricted-globals` row exists for packages that do declare DOM globals; it is not what protects the kernel. The only determinism hazards lint catches that typecheck cannot are `Math.random`, `Date.now`, `new Date` and `Date()`: they exist in `lib: ES2022` and typecheck cleanly.

Determinism enforcement is therefore layered, and the layers are named honestly: typecheck (DOM and Node absence), lint (member-expression selectors), the boundary probe (`scripts/check-boundaries.mjs`, task T5), and review. No single layer is sufficient, and this ADR does not claim it is.

### 2.6 Fixture file convention

Every file under `fixtures/**` is JSON with this envelope:

```json
{
  "fixtureVersion": 1,
  "spec": "openspec/specs/combat-rules/spec.md#tackle-and-dodge",
  "cases": [{ "id": "short-kebab-id", "input": {}, "expected": {} }]
}
```

- `spec` cites the canonical path `openspec/specs/<capability>/spec.md#<requirement>`, never the change-local delta path, so the fixture survives archiving. Resolution order is fixed: (1) any non-archived `openspec/changes/*/specs/<capability>/spec.md` that defines the requirement, then (2) `openspec/specs/<capability>/spec.md`. If two open changes define the same requirement, the fixture is ambiguous and fails the check.
- `<requirement>` is the GitHub-style slug of the `### Requirement: <name>` heading: lowercase, spaces to hyphens, punctuation dropped.
- Archiving normally syncs the delta into `openspec/specs/**`, so the canonical path resolves. The archive skill also permits syncing to be skipped for two cases: a deliberately dropped delta, and a new capability whose delta contains only MODIFIED or REMOVED requirements, which the sync cannot apply. In both cases the fixtures that cite the dropped requirement are deleted by their owner (simulation-architect for `fixtures/kernel/**` and `fixtures/combat/**`'s contract cases, the owning designer otherwise) in the same change, and the archive report records the reason. A fixture left pointing at a requirement that exists only under `openspec/changes/archive/**` is then a defect, not a valid state.
- `cases[].id` is unique within the file and becomes the test name.
- `cases[].id` must name the distinction the case proves. A case whose data cannot separate the rule from its neighbours (for example, an integer-floor case that uses only positive operands, where truncation and floor agree) is wrong, not merely weak.
- All numeric values are integers unless the spec section states otherwise.
- `fixtureVersion` changes only when the envelope shape changes. Changing case values is a spec change and goes through OpenSpec.

`check:boundaries` (task T5) validates this convention mechanically: every `fixtures/**/*.json` must parse against the envelope, and every `spec` value must resolve to an existing file and heading, first under the deltas of any non-archived change and then under `openspec/specs/`.

### 2.7 Scripts

Root `package.json` scripts are the supported entry points. Three groups:

| Script                                                    | Command                                                                                                                          | Purpose                                      |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `verify`                                                  | `format:check && lint && typecheck && test && check:boundaries`                                                                  | Gate for every slice before review           |
| `typecheck`                                               | `tsc -b --pretty false && tsc -p packages/kernel/tsconfig.test.json --pretty false && tsc -p tsconfig.tests.json --pretty false` | Package sources, package tests, root tests   |
| `lint`                                                    | `eslint .`                                                                                                                       | Flat config, section 2.5                     |
| `test` / `test:watch` / `test:coverage`                   | `vitest run` / `vitest` / `vitest run --coverage`                                                                                | All packages and root `tests/`               |
| `format:check` / `format`                                 | `prettier --check .` / `prettier --write .`                                                                                      | Write-side counterpart of the gate           |
| `check:boundaries`                                        | `node scripts/check-boundaries.mjs`                                                                                              | Probes plus fixture validation (section 2.8) |
| `build`                                                   | `pnpm -r --if-present build`                                                                                                     | Package builds                               |
| `spec:init` / `spec:validate` / `spec:list` / `spec:show` | `openspec …`                                                                                                                     | OpenSpec artifacts                           |
| `dev`                                                     | `pnpm --filter @sufob/view dev`                                                                                                  | Inactive until `@sufob/view` exists          |

### 2.8 Permission model for agents

Agent permissions are an ordered rule list where the last matching rule wins (`permissions` in V2 agent frontmatter).

1. **Root tooling config and `scripts/**` are owned by simulation-architect.** `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `tsconfig.base.json`, `tsconfig.tests.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc`, `.prettierignore`, `.nvmrc`, `README.md` and `scripts/**` are the root of trust for the gate. kernel-developer may not edit them and reports the exact root edit it needs instead. kernel-developer owns `packages/kernel/**` (including `packages/kernel/tsconfig.json` and `tsconfig.test.json`) and `tests/**`.
2. **Only spec-driven-dev launches other agents during feature work.** simulation-architect is a `subagent` with no `subagent` permissions. It owns the gate files, so it must not be the agent that decides when the gate is tested: spec-driven-dev launches adversarial-reviewer, and the architect cannot suppress or pre-empt that review. This holds only while the session runs as spec-driven-dev. `build` stays the configured default agent (`opencode.jsonc`) with full access by design, so the guarantee is a workflow guarantee, not a sandbox.
3. **Change artifacts are owned by spec-driven-dev.** It writes `proposal.md`, `tasks.md`, `reports/**`, non-architectural `design.md`, and archives into `openspec/specs/**`. The architect writes `design.md` for contract changes and the `kernel-contract` delta; the designers write their own capability deltas. The permission sets overlap inside `openspec/changes/**`, so this division is a working agreement enforced by review, not a sandbox boundary.
4. **Shell rules match raw command text.** A rule written as `pnpm verify` matches the command `pnpm verify`, not `cd /path && pnpm verify`. Agents run commands bare from the session working directory; chained or prefixed forms are denied by design. Trailing `*` is treated as a prefix match (`pnpm test*`, `git diff*`); a rule without it is an exact match. **This reading is an assumption, not a verified fact:** no deny probe is committed and the matcher is not documented in this repo. The rules are written against it and the assumption is listed under residual risks; T6 adds the probe (moved out of the bootstrap by user decision on 2026-12-03, recorded in the `bootstrap-toolchain` proposal). The bare `pnpm <script>` rules work only if the `pnpm` that resolves first on the agent shell's `PATH` is the version in `packageManager` (12.25.1 today). Otherwise pnpm tries to switch to the pinned version, and on the bootstrap machine that switch fails before the script runs (`bootstrap-toolchain` design D1).
5. **Joint tasks.** T1 and T3 need files in both ownership sets. The PR is authored by both agents in sequence: the architect lands the root files first, then kernel-developer lands the package files, with spec-driven-dev sequencing the two. Neither agent edits the other's paths. In practice T1 (`21e3565`) and T3 (`231fecb`) each landed as one commit carrying both ownership sets; the two-step sequence applies to future joint tasks.

**Residual risks this model does not remove.** State these rather than claim a closed gate:

- **Trust root.** simulation-architect still owns the gate files, and spec-driven-dev chooses the reviewer's prompt and timing. The separation removes self-review by the agent under review, not the possibility of a coordinated change. The remaining controls are git history, the reviewer's mandatory gate-tampering check, and human review of the PR. Making gate-file edits require explicit approval (`effect: ask`) would close it; it is not configured today.
- **`git --output` and redirection.** The reviewer's `git diff*` / `git show*` allows also match `git diff --output=<file>` and shell redirection, which write files. The rule "never pass `--output` or redirection" in the reviewer prompt is prose, not enforcement.
- **Package tsconfigs.** kernel-developer can widen `lib` or `types` in `packages/kernel/tsconfig.json` without touching root config. The only mechanical check is the DOM probe in `scripts/check-boundaries.mjs`, which extends `packages/kernel/tsconfig.json` and fails the gate if `document` becomes visible. It does not detect a widened `lib` that adds a non-DOM library such as `WebWorker` (which declares `setTimeout` but not `document`), or a widened `types` that admits Node globals.
- **Glob semantics.** Agent path rules use `openspec/changes/*/...` and `openspec/changes/**`. Whether `*` crosses `/` is not documented for the agent permission matcher, and the two forms are used with that ambiguity in mind: `*` is written where a single change-name segment is meant, `**` where a recursive match is meant. If `*` does cross `/`, the architect's rules also match `openspec/changes/archive/**`, so it could edit archived artifacts. Untested until T6 adds the deny probe.
- **Formatter, linter and test-runner writes.** Shell rules do not constrain what a permitted command writes. Four vectors survive this model: `pnpm verify` / `pnpm test` / `pnpm lint` execute test and lint files that an agent can author, so a test file can write anywhere the process can; `pnpm lint --fix` is denied only because the granted rule is the exact string `pnpm lint`, which depends on the exact-match reading in item 4; `pnpm format` rewrites every matched file and is granted to no agent; `pnpm build` is agent-authored build-script execution and is granted only to view-developer, whose importer spike cannot be measured without it. These are recorded, not closed; the reviewer treats a diff that touches gate files as a mandatory finding regardless of which agent authored it.
- **Wrapper scripts widen the grant.** `pnpm spec:init` runs `openspec init`, so granting a `pnpm spec:*` wildcard would restore the scaffolding writes the per-subcommand rules exclude. Only `pnpm spec:validate`, `spec:list` and `spec:show` are granted. The same trap applies to any future `spec:*` alias: it is reachable without a new rule only if the wildcard is used, which is why it is not.
- **Staging and commit breadth.** spec-driven-dev may stage explicit paths but is denied `git add -A`, `git add .`, `git add -u`, `git add --all`, `git commit -a` and `git commit -- <path>`; the last two commit working-tree content without staging and would bypass the `git add` denies. It can still stage a gate-file edit authored by simulation-architect by naming that path. Authorship of a commit is therefore not evidence of authorship of its contents; the diff is.
- **Prefix matching chains.** If a trailing `*` is a raw prefix match, a chained command such as `git status; git add -A` matches `git status*` and never reaches the later `git add` rule. Whether the harness splits on `;`, `&&` and `|` before matching is unverified. Until it is, every `*` rule is a potential arbitrary-command vector, including the reviewer's `git diff*`.

`scripts/check-boundaries.mjs` (T5) runs three probes and exits non-zero if any probe stops failing: a generated DOM-using file checked against the kernel tsconfig must fail typecheck, a generated `Math.random()` file must fail lint, and every `fixtures/**/*.json` `spec` reference must resolve under the order defined in section 2.6. Probe files are created under the OS temp directory with a tsconfig that extends the kernel's, never inside the repo, so a failed run leaves no residue and the second `pnpm verify` stays green.

## 3. Alternatives considered

| Alternative                                      | Rejected because                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| npm workspaces                                   | No strict isolation of undeclared dependencies; a kernel file could import a hoisted renderer package without declaring it.               |
| TypeScript 7.x                                   | `typescript-eslint@8.74.0` peer range is `<6.1.0`; lint would not run.                                                                    |
| Jest                                             | Needs a separate transform for ESM + TypeScript; vitest runs both natively and shares config with a future Vite-based view build.         |
| Separate kernel repository                       | Adds cross-repo versioning cost with one developer; project references give the same isolation inside one repo.                           |
| Relying on review alone for determinism          | Review misses single calls such as `Math.random()`; lint rules make the common cases mechanical, and the layers above cover the rest.     |
| Letting kernel-developer own root tooling config | Makes `pnpm verify` self-certifying: the gated agent can relax the gate.                                                                  |
| Blocking `node` and `pnpm exec` shell commands   | Kernel tests need a runner; the script-level allowlist (`pnpm test`, `pnpm typecheck`, …) covers it without granting arbitrary execution. |

## 4. Consequences

**Positive**

- Code in `packages/kernel/src` that touches the DOM, a renderer, wall-clock time, or unseeded randomness fails a layer of `pnpm verify`, and the ADR states which layer and which evasions remain.
- The view package can be created after ADR-001 without changing kernel tooling.
- `pnpm verify` is idempotent: build output goes to `dist/`, never next to sources.
- The gate cannot be redefined by the implementation agent; the trust root and its residual risks are named in section 2.8.

**Negative / known gaps (current state of `main`, re-audited 2026-12-04)**

- `pnpm dev` fails until `@sufob/view` exists (ADR-001 F3).
- The pnpm install path on Node 26 is pnpm 12.25.1 installed first on `PATH` (section 2.1), not corepack; `npx pnpm` is a human-only fallback.
- Agent use of the gate depends on a manual machine setup step: a human installs the pinned pnpm first on `PATH` (`bootstrap-toolchain` design D1). The README setup section documents the install, a version and `PATH` check, `pnpm install` and `pnpm verify`. It does not document D1 steps 2 to 4 (a version check run outside the repository, a bare `pnpm verify` run from an agent shell, and repeating the install on every `packageManager` bump), and it does not mention the `npx pnpm@12.24.0 install` fallback. Nothing in the repository checks the setup.
- The `check:boundaries` lint probe runs `npx eslint`. It resolves the workspace's local `eslint` binary; if that binary is missing, `npx` installs `eslint` from the registry without prompting, because the probe pipes its source through stdin and `npm exec` assumes `--yes` when stdin is not a TTY (npm CLI docs, `npm exec`).
- `.prettierignore` and the ESLint flat config also ignore `.opencode/**`, so agent definition files are outside `format:check` and `lint`. `bootstrap-toolchain` design D5 item 2 assumed the ignore list held only `pnpm-lock.yaml`, `node_modules/`, `dist/` and `openspec/`.
- The shell-matcher reading in section 2.8 item 4 and the glob semantics risk stay unverified until T6 adds the deny probe.
- The test-runner write-through in section 2.8 stays open until T6 decides it.
- `AGENTS.md` references frontend standards as unwritten prose; there is no link and no file until ADR-001 F4 writes it. view-developer holds edit permission on `docs/frontend-standards.md`; ADR-001 §7 still lists the owner as open.

T1 to T5 closed every other bootstrap gap: root and package tsconfigs, the three-pass `typecheck`, ESLint, Prettier, Vitest with the first fixture, `check:boundaries`, the `engines` range, `.nvmrc` and the `*.tsbuildinfo` ignore. `pnpm verify` exits 0 on `main`.

## 5. Follow-up tasks

T1 to T5 landed together in PR #3, one commit per task, rather than one PR each. T6 and any later task is one small PR. Root files are authored by simulation-architect; package files by kernel-developer; T1 and T3 are joint per section 2.8 item 5. The reviewer treats any root-config or `scripts/**` diff as a mandatory check (adversarial-reviewer.md "Mandatory blocking checks").

| ID  | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Owner                        | Done when                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Scaffold `packages/kernel` (`package.json` name `@sufob/kernel`; `tsconfig.json` extends base with `lib: ["ES2022"]`, `rootDir`, `outDir`, `tsBuildInfoFile`, `include: ["src"]`; `tsconfig.test.json` per section 2.4; empty `src/index.ts`); root `tsconfig.json` solution file; `tsconfig.tests.json`; update the `typecheck` script to all three passes; narrow `engines` to `^24.0.0 \|\| >=26.0.0`; add `*.tsbuildinfo` to `.gitignore`                     | architect + kernel-developer | `pnpm typecheck` passes; a probe file using `document` in kernel source fails typecheck                                                                              |
| T2  | `eslint.config.js` with typescript-eslint recommended rules and the kernel rules in section 2.5, including the comment listing what the rules do not catch                                                                                                                                                                                                                                                                                                        | architect                    | `pnpm lint` passes; a probe file using `Math.random()` in `packages/kernel/src` fails lint                                                                           |
| T3  | `vitest.config.ts`; one smoke test that loads the first real kernel fixture; that fixture plus its matching capability delta under `openspec/changes/<change>/specs/`                                                                                                                                                                                                                                                                                             | architect + kernel-developer | `pnpm test` passes and fails when `expected` is mutated                                                                                                              |
| T4  | `.prettierrc`, `.prettierignore` (`pnpm-lock.yaml`, `node_modules/`, `dist/`, `openspec/`)                                                                                                                                                                                                                                                                                                                                                                        | architect                    | `pnpm format:check` passes twice in a row                                                                                                                            |
| T5  | `scripts/check-boundaries.mjs` (three probes per section 2.8), its `package.json` script, `.nvmrc` (`24`), and the README setup section documenting the pnpm 12.25.1 install step from `bootstrap-toolchain` design D1, with `npx pnpm@12.24.0 install` as a human-only fallback                                                                                                                                                                                  | architect                    | `pnpm verify` exits 0 twice, and the script fails if any probe stops failing                                                                                         |
| T6  | Decide the test-runner write-through: either make `pnpm test` unable to reach gate files (isolated working copy, container, or a vitest setup whose cwd is a copy of the package) or accept the risk and make the reviewer's gate-file diff check a required PR-template item. Also commit the shell-matcher deny probe (exact match, trailing-`*` prefix match, chained commands, `*` versus `**` glob depth), moved here from T1 by user decision on 2026-12-03 | architect                    | the decision is written into section 2.8 with the risk either closed or explicitly accepted, and the deny probe results replace the assumption in section 2.8 item 4 |

T1–T5 together make `pnpm verify` green. T5 is last because it depends on T1–T4 existing. T6 does not gate the bootstrap: it is the follow-up that either closes the test-runner write-through recorded in section 2.8 or marks it accepted, and that verifies the matcher assumptions.

**Status at re-audit (2026-12-04).** T1 to T5 are done, landed by the `bootstrap-toolchain` change (SUF-16) and merged in PR #3 (`2c48e5c`):

| ID  | Commit    |
| --- | --------- |
| T1  | `21e3565` |
| T2  | `b851e35` |
| T3  | `231fecb` |
| T4  | `0d8c440` |
| T5  | `0a3270c` |

T5 landed without the README's `npx` fallback and without `bootstrap-toolchain` design D1 steps 2 to 4; section 4 records the gap. T6 is open and has no Jira card yet.

## 6. Verification

- `pnpm verify` exits 0 after T1–T5, and a second consecutive run also exits 0 (idempotence).
- `scripts/check-boundaries.mjs` fails when a probe stops failing: when the DOM probe compiles, when the `Math.random` probe lints clean, or when a fixture `spec` reference does not resolve.
- `pnpm spec:validate` exits 0.
- Reviewer re-audits this ADR against the implementation before the change is archived.

Result on 2026-12-04, on `main` at `aa048ad`: `pnpm verify` exits 0, with `check:boundaries` reporting the DOM probe, the lint probe and both fixtures OK. `openspec validate --all` passes. The re-audit ran under SUF-21; its findings are recorded in that pull request.
