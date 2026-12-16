# Adversarial review dispositions — 2026-12-16

Reviewer run against the uncommitted SUF-10 diff. All seven blocking findings were addressed in
artifacts + code, then the gate was re-run green (`pnpm verify` ×2, 33 files / 465 tests; scoped
`openspec validate` valid).

| # | Severity | Finding | Disposition |
|---|----------|---------|-------------|
| 1 | High | `createOverworldState` validated the injected catalog but `createMonsterCharacter` instantiated from the global catalog | Fixed: added `instantiateMonsterCharacter(template, instanceId)`; `createOverworldState` looks up the injected map and instantiates from the validated template. Test added with an injected-only `test-mob` template. |
| 2 | High | `selectSpawnCandidates` sorted `(x, y)` while spec/design say `(y, x)`, and no delta updated the requirement | Fixed: sort changed to `(y, x)`; MODIFIED delta added retaining all original scenario names. |
| 3 | Medium | `createOverworldState` did not sort anchors (delta requires `(y, x)`) | Fixed: iterates a sorted copy; test uses reversed anchor order. |
| 4 | Medium | `queryMobGroups` constant mapId predicate; `MonsterGroup` has no mapId | Fixed by decision: current-map semantics (returns `[]` when `mapId !== currentMapId`); delta reworded; non-current-map test added. |
| 5 | Medium | Duplicate `OverworldState`/`MonsterGroup` types; barrel exported one without `respawnTimers` | Fixed: canonical types in `overworld-phase/types.ts` (with `respawnTimers`); `world/types.ts` + `world/events/types.ts` re-export them; dead `MobGroupState` removed; barrel consistent. |
| 6 | Medium | Test-coverage claim overstated; missing scenarios | Fixed: added assertions for independent timers, non-current/empty map, unavailable `respawnTurnsRemaining`, injected catalog, unsorted-anchor sort. |
| 7 | Low | `design.md` cited deleted fixtures and used `baseStats`/`name = templateId` | Fixed: design Context and Decision 1 updated to `stats` and the actual `name`/stat mapping. |

No gate tampering (no `package.json`, eslint/vitest/tsconfig, or `scripts/**` changes). No
`Math.random`/`Date.now`/timers in `packages/kernel/src`; no DOM/React/Node imports in the new
monster/world files. `engageMobGroup` error precedence and `advanceOverworldTurn` enemy
preservation confirmed correct.

Evidence: `reports/2026-12-16-verify-1.md`, `reports/2026-12-16-verify-2.md`,
`reports/2026-12-16-spec-validate-after-remediation.md`.
