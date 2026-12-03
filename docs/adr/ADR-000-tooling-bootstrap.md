# ADR-000: Tooling Bootstrap

- **Status:** Proposed (revised after review of `c5ff78f`; pending adversarial-reviewer)
- **Date:** 2026-12-03
- **Owner:** simulation-architect
- **Records commits:** `7dc37fb` (workspace bootstrap), `3c191a6` (install, OpenSpec init)
- **Supersedes:** none
- **Related:** ADR-001 renderer (open), ADR-002 grid projection (open), ADR-003 persistence and desktop packaging (open)

## 1. Context

SUFOB isolates a deterministic, pure-TypeScript simulation kernel behind a command/event boundary (`docs/prd/_sufob.md`). The renderer, grid projection, and persistence mechanism are still open (`docs/prd/scope-mvp.md` §4, items 1–3). Before any kernel code exists, the repository needs a toolchain that:

1. Typechecks and tests the kernel with no DOM, renderer, or React types in scope.
2. Lets the view package be added later without touching kernel tooling.
3. Supports OpenSpec change artifacts (`openspec/**`) as the planning source of truth.
4. Catches determinism hazards (wall-clock time, unseeded randomness) better than prose review alone, and says plainly what it does not catch.

This ADR records the tooling already committed and fixes the conventions the next slices depend on. It does not decide renderer, projection, grid geometry, or persistence.

**Dependency on future specs.** `docs/spec/kernel-contract.md`, `docs/spec/combat-rules.md`, `docs/spec/world-and-encounters.md` and `docs/spec/progression.md` do not exist yet; kernel-contract v0.1 creates the first of them. This ADR fixes interfaces those specs will fill in, so any rule below that cites them is a forward reference, not a claim that they exist today.

## 2. Decision

### 2.1 Runtime and package manager

| Item            | Value                                              | Source                                                                       |
| --------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- |
| Node.js         | `^24.0.0 \|\| >=26.0.0` (`package.json` `engines`) | Intersection of dependency engine ranges; see the note below                 |
| Package manager | `pnpm@12.25.1` (`package.json` `packageManager`)   | Workspace support, strict dependency isolation, lockfile supply-chain checks |
| Module system   | ESM only (`"type": "module"`)                      | No CommonJS in any package                                                   |

**Node 25 is excluded on purpose.** `vitest@5.1.2` declares `^22.12.0 || ^24.0.0 || >=26.0.0` (`pnpm-lock.yaml`), so a `>=24.0.0` floor would admit Node 25, which the toolchain rejects. `.nvmrc` pins 24 for contributors.

Observed on the bootstrap machine (Node v26.13.0):

- `corepack` is not on `PATH`, so `corepack prepare` cannot be used.
- The pnpm self-installer requests `@pnpm/linux-x64`, which is not a published package name; the real optional dependency is `@pnpm/exe.linux-x64@12.25.1`. The self-install therefore fails.
- Working path: `npx pnpm@12.24.0 install`, which honors `packageManager` and runs as pnpm 12.25.1.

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
docs/spec/         kernel-contract, combat-rules, world-and-encounters, progression
docs/spikes/       measured spike results (view-developer)
openspec/          OpenSpec config, changes, specs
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

**Test projects.** Tests need `node` and `vitest` types, so they cannot share the kernel source project. Each package with tests gets a second, non-composite project:

| Project                              | `types`    | `lib`        | Includes            | Emits           |
| ------------------------------------ | ---------- | ------------ | ------------------- | --------------- |
| `packages/kernel/tsconfig.json`      | `[]`       | `["ES2022"]` | `src/**`            | yes, to `dist/` |
| `packages/kernel/tsconfig.test.json` | `["node"]` | `["ES2022"]` | `src/**`, `test/**` | no (`noEmit`)   |

Root `tsconfig.json` is a solution file: `files: []`, `composite: false`, references only `packages/kernel`. A composite project with no input files is a TypeScript configuration error, so the root must not inherit `composite`. The `typecheck` script therefore runs `tsc -b` for sources and `tsc -p packages/kernel/tsconfig.test.json --noEmit` for tests; without the second command the test directories are never typechecked.

**Dependency direction.** `packages/view` may reference `packages/kernel`. `packages/kernel` has no project reference to `packages/view` and no runtime dependency on any renderer, React, or DOM package.

**Kernel runtime dependencies.** `@sufob/kernel` starts with zero runtime dependencies. Adding one (for example a schema validator for content loaders) requires an amendment to this ADR before the dependency lands.

### 2.5 Lint rules that enforce kernel boundaries

The ESLint flat config (`eslint.config.js`, task T2) applies these rules to `packages/kernel/src/**`:

| Rule                    | Configuration                                                                                                                                                                        | Hazard blocked                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `no-restricted-syntax`  | `MemberExpression[object.name='Math'][property.name='random']`, same with `property.value='random'` for computed access; the same pair of selectors for `Date`                       | Unseeded randomness and wall-clock reads are the primary determinism hazard. Randomness comes only from the seeded PRNG defined in `docs/spec/kernel-contract.md`. |
| `no-restricted-syntax`  | `MemberExpression[object.name='Date'][property.name='now']`, `property.value='now'`; `NewExpression[callee.name='Date']`; `CallExpression[callee.name='Date']`                       | Wall-clock time in rules                                                                                                                                           |
| `no-restricted-imports` | `patterns: [{ group: ["node:*", "fs", "fs/promises", "path", "os", "crypto", "process", "child_process"] }]` and `paths: ["phaser", "pixi.js", "react", "react-dom", "@sufob/view"]` | Renderer, UI, or platform coupling                                                                                                                                 |
| `no-restricted-globals` | `setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask`                                                                                                               | Async or timed state mutation; command handlers mutate synchronously                                                                                               |

**What these rules do not catch.** State this in the config comment; do not let the ADR imply otherwise:

- Computed or aliased access such as `Math["random"]()`, `const { random } = Math`, `Reflect.get(Math, "random")`, `globalThis.setTimeout(...)`, `(0, setTimeout)(...)`.
- `await import("node:" + "fs")`, `process.getBuiltinModule("fs")`, `createRequire`.
- `no-restricted-imports` only matches exact specifiers under `paths`; `node:*` and bare `fs` require the `patterns.group` form shown above.
- `no-restricted-globals` matches identifiers that resolve to a global variable; `globalThis.x` member access is outside its scope.

`setTimeout`, `requestAnimationFrame`, `window`, `document` and `performance` are already typecheck errors in the kernel because `lib: ["ES2022"]` and `types: []` remove them; the lint rows for those names are defence in depth for the view package and for any future package that includes DOM types. The only hazards lint catches that typecheck cannot are `Math.random`, `Date.now`, `new Date` and `Date()`: they exist in `lib: ES2022` and typecheck cleanly.

Determinism enforcement is therefore layered, and the layers are named honestly: typecheck (DOM and Node absence), lint (member-expression selectors), the committed boundary probe (`scripts/check-boundaries.mjs`, task T5), and review. No single layer is sufficient, and this ADR does not claim it is.

### 2.6 Fixture file convention

Every file under `fixtures/**` is JSON with this envelope:

```json
{
  "fixtureVersion": 1,
  "spec": "docs/spec/combat-rules.md#tackle-and-dodge",
  "cases": [{ "id": "short-kebab-id", "input": {}, "expected": {} }]
}
```

- `spec` must point to a heading that exists in a file under `docs/spec/`. A fixture committed before its spec section exists is invalid; fixtures land in the same change as the spec section they encode.
- `cases[].id` is unique within the file and becomes the test name.
- `cases[].id` must name the distinction the case proves. A case whose data cannot separate the rule from its neighbours (for example, an integer-floor case that uses only positive operands, where truncation and floor agree) is wrong, not merely weak.
- All numeric values are integers unless the spec section states otherwise.
- `fixtureVersion` changes only when the envelope shape changes. Changing case values is a spec change and goes through OpenSpec.

### 2.7 Scripts

Root `package.json` scripts are the supported entry points. Three groups:

| Script                                                    | Command                                                                             | Purpose                                     |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------- |
| `verify`                                                  | `format:check && lint && typecheck && test && check:boundaries`                     | Gate for every slice before review          |
| `typecheck`                                               | `tsc -b --pretty false && tsc -p packages/kernel/tsconfig.test.json --pretty false` | Sources and tests                           |
| `lint`                                                    | `eslint .`                                                                          | Flat config, section 2.5                    |
| `test` / `test:watch` / `test:coverage`                   | `vitest run` / `vitest` / `vitest run --coverage`                                   | All packages and root `tests/`              |
| `format:check` / `format`                                 | `prettier --check .` / `prettier --write .`                                         | Write-side counterpart of the gate          |
| `check:boundaries`                                        | `node scripts/check-boundaries.mjs`                                                 | Proves the boundary probes fail as intended |
| `build`                                                   | `pnpm -r --if-present build`                                                        | Package builds                              |
| `spec:init` / `spec:validate` / `spec:list` / `spec:show` | `openspec …`                                                                        | OpenSpec artifacts                          |
| `dev`                                                     | `pnpm --filter @sufob/view dev`                                                     | Inactive until `@sufob/view` exists         |

### 2.8 Permission model for agents

Agent permissions are an ordered rule list where the last matching rule wins (`permissions` in V2 agent frontmatter). Two consequences are normative here:

1. **Root tooling config is owned by simulation-architect.** `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc`, `.prettierignore`, `.nvmrc` and `README.md` are the root of trust for the gate. kernel-developer may not edit them, so `pnpm verify` cannot be redefined by the agent it gates. kernel-developer owns `packages/kernel/**` (including its own package tsconfigs) and `tests/**`, and reports the exact root edit it needs instead of making it.
2. **Shell rules match raw command text.** A rule written as `pnpm verify` matches the command `pnpm verify`, not `cd /path && pnpm verify`. Agents run commands bare from the session working directory; chained or prefixed forms are denied by design.

`scripts/check-boundaries.mjs` is committed code, not a manual step, so the two probe claims (DOM usage fails typecheck, `Math.random()` fails lint) are executed by `pnpm verify` on every run rather than asserted in prose.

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
- The gate cannot be redefined by the agent it gates.

**Negative / known gaps (current state of `main`)**

- `pnpm typecheck` fails: no root `tsconfig.json` with project references exists yet.
- `pnpm lint` fails: no `eslint.config.js` exists yet.
- `pnpm format:check` fails: no `.prettierrc` exists, and `pnpm-lock.yaml` plus `openspec/` are not ignored.
- `pnpm test` fails: `vitest run` with zero test files exits non-zero, and no `vitest.config.ts` exists.
- `pnpm check:boundaries` fails: `scripts/check-boundaries.mjs` does not exist.
- `pnpm dev` fails until `@sufob/view` exists.
- `package.json` still declares `node: >=24.0.0`, which admits Node 25; task T1 corrects it.
- The pnpm install path on Node 26 depends on `npx` (section 2.1), not corepack.

## 5. Follow-up tasks

Each task is one small PR. Root files are authored by simulation-architect; package files by kernel-developer. Both may edit in the same PR only when the change is atomic (T1), and the reviewer treats any root-config diff as a mandatory check (section 2.8).

| ID  | Task                                                                                                                                                                                                                                                                                                                   | Owner                        | Done when                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ |
| T1  | Scaffold `packages/kernel` (`package.json` name `@sufob/kernel`, `tsconfig.json` extends base with `lib: ["ES2022"]`, `rootDir`, `outDir`, `tsBuildInfoFile`, empty `src/index.ts`); root `tsconfig.json` solution file; correct `engines` to `^24.0.0 \|\| >=26.0.0`; add `dist/` and `*.tsbuildinfo` to `.gitignore` | architect + kernel-developer | `pnpm typecheck` passes; a probe file using `document` in kernel source fails typecheck    |
| T2  | `eslint.config.js` with typescript-eslint recommended rules and the kernel rules in section 2.5, including the comment listing what the rules do not catch                                                                                                                                                             | architect                    | `pnpm lint` passes; a probe file using `Math.random()` in `packages/kernel/src` fails lint |
| T3  | `vitest.config.ts`, one smoke test that loads a fixture, and the first real kernel fixture with its matching `docs/spec` section                                                                                                                                                                                       | architect + kernel-developer | `pnpm test` passes and fails when `expected` is mutated                                    |
| T4  | `.prettierrc`, `.prettierignore` (`pnpm-lock.yaml`, `node_modules/`, `dist/`, `openspec/`), and a one-time `pnpm format` over existing docs                                                                                                                                                                            | architect                    | `pnpm format:check` passes twice in a row                                                  |
| T5  | `scripts/check-boundaries.mjs` wired into `verify`; `.nvmrc` (`24`); README setup section documenting the `npx pnpm` install path                                                                                                                                                                                      | architect                    | `pnpm verify` exits 0, and the script fails if either probe stops failing                  |

T1–T5 together make `pnpm verify` green. T5 is last because it depends on T1–T4 existing.

## 6. Verification

- `pnpm verify` exits 0 after T1–T5, and a second consecutive run also exits 0 (idempotence).
- `scripts/check-boundaries.mjs` proves both boundary checks run, not just that the commands pass: it fails when the DOM probe compiles or the `Math.random` probe lints.
- `pnpm spec:validate` exits 0.
- Reviewer re-audits this ADR against the implementation before the change is archived.
