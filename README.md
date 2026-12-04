# SUFOB

Single-player, DOFUS-inspired tactical RPG built as a pure-TypeScript simulation kernel behind a command/event boundary, with a replaceable view layer.

## Project status

OpenSpec bootstrap change `bootstrap-toolchain` (tasks T1–T5). `pnpm verify` is the gate and must pass twice in a row before any slice is reviewed.

## Setup

This section documents the one-time toolchain install needed before `pnpm verify` can run.

### Install pnpm 12.25.1

The repository pins `pnpm@12.25.1` in `package.json` (`packageManager`). `corepack` is not available on this machine, so use npm:

```bash
npm install -g pnpm@12.25.1
```

On this machine that lands at `~/.local/bin/pnpm`. Verify:

```bash
pnpm --version        # 12.25.1
which pnpm            # ~/.local/bin/pnpm
```

If `~/.local/bin` is not first on your `PATH`, add it:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

The install path is environment-only (a symlink or user-install), not a repo file. `package.json` keeps `packageManager: "pnpm@12.25.1"`; no pnpm setting is added to `pnpm-workspace.yaml`.

### Install dependencies

```bash
pnpm install
```

### Run the gate

```bash
pnpm verify
```

`verify` runs `format:check && lint && typecheck && test && check:boundaries`, in that order. It must pass twice in a row before a change is reviewed (idempotence).

## Tooling contract

The gate is rooted in `scripts/**` and root config (`package.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc`, `.prettierignore`, `tsconfig.*`, `.nvmrc`). These are owned by simulation-architect; kernel-developer must not edit them. See `docs/adr/ADR-000-tooling-bootstrap.md` §2.

OpenSpec artifacts under `openspec/changes/` are the planning source of truth. `pnpm spec:validate --all` must exit 0.
