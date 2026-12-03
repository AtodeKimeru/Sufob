# ADR-000: Tooling Bootstrap

- **Status:** Proposed (pending adversarial-reviewer)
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
4. Catches determinism hazards (wall-clock time, unseeded randomness) mechanically rather than by review alone.

This ADR records the tooling already committed and fixes the conventions the next slices depend on. It does not decide renderer, projection, grid geometry, or persistence.

## 2. Decision

### 2.1 Runtime and package manager

| Item | Value | Source |
|---|---|---|
| Node.js | `>=24.0.0` (`package.json` `engines`) | Floor set above the strictest dependency: `@fission-ai/openspec@2.3.0` needs `>=22.20.0`, `vitest@5.1.2` needs `>=22.12` |
| Package manager | `pnpm@12.25.1` (`package.json` `packageManager`) | Workspace support, strict dependency isolation, lockfile supply-chain checks |
| Module system | ESM only (`"type": "module"`) | No CommonJS in any package |

Observed on the bootstrap machine (Node v26.13.0):

- `corepack` is not on `PATH`, so `corepack prepare` cannot be used.
- The standalone pnpm binary `@pnpm/linux-x64@12.25.1` is not published on the npm registry; the self-installer fails.
- Working path: `npx pnpm@12.24.0 install`, which honors `packageManager` and runs as pnpm 12.25.1.

### 2.2 Pinned dev dependencies

Resolved versions from `pnpm-lock.yaml`:

| Package | Range | Resolved | Note |
|---|---|---|---|
| `typescript` | `~6.0.3` | 6.0.3 | **Pinned to 6.0.x.** `typescript-eslint@8.74.0` peer range is `<6.1.0`; TypeScript 7 breaks linting. Revisit when typescript-eslint widens its peer range. |
| `typescript-eslint` | `^8.74.0` | 8.74.0 | |
| `eslint` | `^10.16.0` | 10.16.0 | Flat config only |
| `vitest` | `^5.1.2` | 5.1.2 | Single test runner for all packages |
| `@vitest/coverage-v8` | `^5.1.2` | 5.1.2 | |
| `prettier` | `^3.10.1` | 3.10.1 | |
| `tsx` | `^4.23.15` | 4.23.15 | Running scripts (balance harness, fixture checks) without a build step |
| `@types/node` | `^24.0.0` | 24.19.4 | Root scripts and tests only; never visible to `packages/kernel/src` |
| `@fission-ai/openspec` | `^2.3.0` | 2.3.0 | OpenSpec CLI, schema `spec-driven` |

`pnpm-workspace.yaml` also records:

- `allowBuilds: esbuild: true`, the only dependency allowed to run install scripts (needed by `vite` and `tsx`).
- `minimumReleaseAgeExclude: @fission-ai/openspec@2.3.0`, added automatically because 2.3.0 was younger than pnpm's minimum release age. Remove the entry once that release passes the threshold.

### 2.3 Repository layout

```
packages/kernel/   @sufob/kernel  pure-TS simulation (kernel-developer)
packages/view/     @sufob/view    renderer + React HUD (view-developer), created after ADR-001
content/           versioned JSON catalogs: spells, monsters, items, maps (world-progression-designer)
fixtures/          numeric golden cases: kernel/, combat/, world/, progression/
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

**Kernel isolation rule.** `packages/kernel/tsconfig.json` must set `"lib": ["ES2022"]` explicitly. When `lib` is omitted, TypeScript adds the DOM library by default, which would let `window`, `document`, and `requestAnimationFrame` typecheck inside the kernel. With `lib: ["ES2022"]` and `types: []`, any DOM or Node API used in kernel source fails `pnpm typecheck`.

**Dependency direction.** `packages/view` may reference `packages/kernel`. `packages/kernel` has no project reference to `packages/view` and no runtime dependency on any renderer, React, or DOM package.

**Kernel runtime dependencies.** `@sufob/kernel` starts with zero runtime dependencies. Adding one (for example a schema validator for content loaders) requires an amendment to this ADR before the dependency lands.

### 2.5 Lint rules that enforce kernel boundaries

The ESLint flat config (`eslint.config.js`, follow-up task T1) must apply these rules to `packages/kernel/src/**`:

| Rule | Configuration | Hazard blocked |
|---|---|---|
| `no-restricted-properties` | `Math.random`, `Date.now`, `performance.now` | Unseeded randomness and wall-clock reads break replay determinism. Randomness comes only from the seeded PRNG defined in `docs/spec/kernel-contract.md`. |
| `no-restricted-syntax` | `NewExpression[callee.name='Date']` | Wall-clock time in rules |
| `no-restricted-globals` | `setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask` | Async or timed state mutation; command handlers mutate synchronously |
| `no-restricted-imports` | `phaser`, `pixi.js`, `react`, `react-dom`, `@sufob/view`, `node:*` | Renderer, UI, or platform coupling |

Typecheck catches DOM globals (section 2.4); lint catches the cases typecheck cannot, such as `Math.random`, which exists in `lib: ES2022`.

### 2.6 Fixture file convention

Every file under `fixtures/**` is JSON with this envelope:

```json
{
  "fixtureVersion": 1,
  "spec": "docs/spec/combat-rules.md#tackle",
  "description": "One sentence describing what the cases prove",
  "cases": [
    { "id": "short-kebab-id", "input": {}, "expected": {} }
  ]
}
```

- `spec` points to the spec section the cases encode. A fixture without a `spec` reference is invalid.
- `cases[].id` is unique within the file and becomes the test name.
- All numeric values are integers unless the spec section states otherwise.
- `fixtureVersion` changes only when the envelope shape changes. Changing case values is a spec change and goes through OpenSpec.

### 2.7 Scripts

Root `package.json` scripts are the only supported entry points:

| Script | Command | Purpose |
|---|---|---|
| `typecheck` | `tsc -b --pretty false` | Builds all project references |
| `lint` | `eslint .` | Flat config, section 2.5 |
| `test` | `vitest run` | All packages and root `tests/` |
| `format:check` | `prettier --check .` | |
| `verify` | `format:check && lint && typecheck && test` | Gate for every slice before review |
| `spec:validate` | `openspec validate --all` | OpenSpec artifact check |
| `dev` | `pnpm --filter @sufob/view dev` | Inactive until `@sufob/view` exists |

## 3. Alternatives considered

| Alternative | Rejected because |
|---|---|
| npm workspaces | No strict isolation of undeclared dependencies; a kernel file could import a hoisted renderer package without declaring it. |
| TypeScript 7.x | `typescript-eslint@8.74.0` peer range is `<6.1.0`; lint would not run. |
| Jest | Needs a separate transform for ESM + TypeScript; vitest runs both natively and shares config with a future Vite-based view build. |
| Separate kernel repository | Adds cross-repo versioning cost with one developer; project references give the same isolation inside one repo. |
| Relying on review alone for determinism | Review misses single calls such as `Math.random()`; lint rules make the check mechanical. |

## 4. Consequences

**Positive**

- Kernel code that touches the DOM, a renderer, wall-clock time, or unseeded randomness fails `pnpm verify` before review.
- The view package can be created after ADR-001 without changing kernel tooling.
- Fixture files share one envelope, so kernel-developer can write one loader for all golden tests.

**Negative / known gaps (current state of `main`)**

- `pnpm typecheck` fails: no root `tsconfig.json` with project references exists yet.
- `pnpm lint` fails: no `eslint.config.js` exists yet.
- `pnpm format:check` uses Prettier defaults: no `.prettierrc` or `.prettierignore` exists, so `pnpm-lock.yaml` and `openspec/` may be reformatted.
- `pnpm test` finds no tests and no `vitest.config.ts` exists.
- `pnpm dev` fails until `@sufob/view` exists.
- No `.nvmrc` pins the Node version for contributors.
- The pnpm install path on Node 26 depends on `npx` (section 2.1), not corepack.

## 5. Follow-up tasks

Each task is one small PR. All are owned by kernel-developer except where noted.

| ID | Task | Done when |
|---|---|---|
| T1 | Add `eslint.config.js` with typescript-eslint recommended rules and the kernel rules in section 2.5 | `pnpm lint` passes on an empty repo; a probe file using `Math.random()` in `packages/kernel/src` fails lint |
| T2 | Add root `tsconfig.json` (`files: []`, references to `packages/kernel`) and scaffold `packages/kernel` (`package.json` name `@sufob/kernel`, `tsconfig.json` with `lib: ["ES2022"]`, empty `src/index.ts`) | `pnpm typecheck` passes; a probe file using `document` in kernel source fails typecheck |
| T3 | Add `vitest.config.ts` and one smoke test that loads a fixture envelope from `fixtures/kernel/` | `pnpm test` runs and passes one test |
| T4 | Add `.prettierrc` and `.prettierignore` (ignore `pnpm-lock.yaml`, `node_modules/`, `dist/`) | `pnpm format:check` passes |
| T5 | Add `.nvmrc` (`24`) and a README "Setup" section documenting the `npx pnpm` install path | A fresh clone installs with the documented commands |

T1–T4 together make `pnpm verify` green. Kernel-contract v0.1 implementation does not start until `pnpm verify` passes.

## 6. Verification

- `pnpm verify` exits 0 after T1–T5.
- Probe files (not committed) prove both boundary checks: DOM usage fails typecheck, `Math.random()` fails lint.
- `pnpm spec:validate` exits 0.
