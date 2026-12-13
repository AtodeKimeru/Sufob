# Tasks

## Step 0: Create the feature branch (MUST BE FIRST)
- [x] 0.1 Create feature branch `feature/SUF-48-tiled-parser` from current HEAD — verify: `git branch --show-current` outputs `feature/SUF-48-tiled-parser`.

## Step 1: Spec delta and fixtures before code
- [x] 1.1 Spec delta `specs/grid/spec.md` exists with `parseTiledMap` and `createMapRegistry` requirements and all scenarios — verify: file exists at `openspec/changes/suf-48-tiled-parser/specs/grid/spec.md`; `openspec status` shows specs done.
- [x] 1.2 Fixture `fixtures/grid/tiled-contract.json` created with valid combat map, valid overworld map, malformed maps (non-object, dimensions > 256 or non-positive, invalid/missing mapId, invalid/missing mapClass, missing required tile/object layers, invalid data length, tile flip flags, template objects, non-point objects, out-of-bounds objects, duplicate cells in same layer, overlapping team spawn cells, missing/malformed exit properties) — verify: fixture exists and cites `openspec/specs/grid/spec.md#Tiled JSON Map Rules Parsing (parseTiledMap)`.
- [x] 1.3 Fixture `fixtures/grid/registry.json` created with valid multi-map collection, duplicate mapId, dangling target mapId, out-of-bounds entry cell, blocked entry cell, and precedence ordering — verify: fixture exists and cites `openspec/specs/grid/spec.md#Map Content Registry (createMapRegistry)`.

## Step 2: Failing tests before implementation (MANDATORY)
- [x] 2.1 Write failing test suite in `packages/kernel/test/map-tiled.test.ts` consuming `fixtures/grid/tiled-contract.json` and `fixtures/grid/registry.json` — verify: tests fail before implementation; failure output recorded in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-failing-tests.md`.

## Step 3: Implementation
- [x] 3.1 Implement `parseTiledMap(raw: unknown): ParseTiledMapResult` in `packages/kernel/src/map/tiled.ts` — verify: pure function with zero DOM/canvas dependencies, dense Uint8Array buffers, flip mask `0x0FFFFFFF`, integer floor division, total sorting, and typed error union.
- [x] 3.2 Implement `createMapRegistry(maps: readonly MapRules[]): MapRegistryResult` in `packages/kernel/src/map/tiled.ts` — verify: pure registry validation with `duplicate-map-id`, `missing-target-map`, `entry-out-of-bounds`, `entry-blocked` precedence order, returning immutable `MapRegistry` instance on success.
- [x] 3.3 Create `packages/kernel/src/map/index.ts` exporting all map types, parser, and registry; re-export them from `packages/kernel/src/index.ts` — verify: `pnpm typecheck` compiles clean.
- [x] 3.4 All tests in `packages/kernel/test/map-tiled.test.ts` pass — verify: `pnpm test -- map-tiled` exits 0.
- [x] 3.5 Test review: review existing tests to ensure zero regressions — verify: recorded in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-test-review.md`. No existing tests deleted.

## Step 4: Verification gate
- [x] 4.1 Run `pnpm verify` twice consecutively — verify: both runs exit 0 (format:check, lint, typecheck, test, check:boundaries); output recorded in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-verify.md`.
- [x] 4.2 Run `pnpm spec:validate` — verify: exits 0 with deltas coherent.

## Step 5: Boundary probes
- [x] 5.1 Run boundary probes via `check:boundaries` (enforced as part of verify gate) — verify: kernel isolation holds, fixture spec references resolve; recorded in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-boundary-probes.md`.

## Step 6: Review
- [ ] 6.1 Adversarial review via `adversarial-reviewer` subagent with commit range and change name — verify: findings addressed and recorded in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-adversarial-review.md`.

## Workflow follow-up
- Manual playtest: N/A — Map parsing and content registry are headless, pure-TypeScript data transformations and validation functions with no interactive playability; no runtime combatant or view interaction to manually playtest (mandatory step 7 marked N/A).
- Documentation: N/A — Implements ADR-002 §2.4 and §5 F4 as specified; introduces no architectural modifications or changes to existing ADRs (mandatory step 8 marked N/A).
- Archive the change after review requirements are satisfied: sync `specs/grid/spec.md` into `openspec/specs/grid/spec.md`, run `pnpm spec:validate`, record archive report in `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-archive.md`, move to archive directory via `git mv`, and update Jira card SUF-48 to Done.
