# Tasks

## 1. Fix startCombat MP sync implementation

- [x] 1.1 Fix player combatant `currentMp` in `start-combat.ts` to sync from `player.character.currentMp` then override to `BASE_MP` (3) — implement the two-step behavior required by spec line 307
- [x] 1.2 Verify the fix produces correct combatant array where player `currentMp` is 3 (overridden) and enemy `currentMp` remains synced from character sheet

## 2. Run verification gate

- [x] 2.1 Run `pnpm verify` and confirm format:check, lint, typecheck, test all pass
- [x] 2.2 Save `pnpm verify` output under `openspec/changes/suf-60-combat-mp-sync/reports/`

## Workflow follow-up

- [x] Archive the change after review requirements are satisfied
- [x] Verify the archived result