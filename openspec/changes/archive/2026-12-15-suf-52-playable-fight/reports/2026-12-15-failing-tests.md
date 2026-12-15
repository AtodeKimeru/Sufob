# Failing tests (red phase) — SUF-52 kernel slices 1–3

Date: 2026-12-15. Branch: `feature/SUF-52-playable-fight`.

The failing tests were authored and run by the `kernel-developer` subagent before any
implementation, from the fixtures written by `simulation-architect`. The agent's shell
does not allow writing under `openspec/changes/<change>/reports/`, so the red-phase
output it captured is recorded here verbatim by spec-driven-dev.

Command run: `pnpm test` (bare form; the agent's shell only permits `pnpm test`).

## Red-phase output (before implementation)

```
Test Files  3 failed | 22 passed (25)
Tests       35 failed | 335 passed (370)
```

Failure reasons observed, all "fails for the right reason" (the behavior is absent):

- `evaluateCombat is not a function` — `combat/evaluate-combat.ts` did not exist.
- `runEnemyTurn is not a function` — `combat/enemy-ai.ts` did not exist.
- Targeted casts left HP unchanged, e.g. `enemy-a` at 8 HP instead of 4 (strike),
  2 HP instead of 0 (burst overkill), 12/12 HP (spark/shove/mend not applying the fixed
  damage table), and `player` at 10 HP in the enemy-damages-player case.
- Self / ghost / defeated targets returned `{ ok: true }` instead of `{ ok: false, error: "invalid-target" }`.
- Purity test failed because the target `Character` object was reused unchanged (no damage applied).

## Post-implementation (green)

`pnpm test`: `Test Files 25 passed (25)`, `Tests 370 passed (370)`
(331 pre-existing + 39 new across `combat-damage`, `combat-victory`, `combat-enemy-ai`).

`pnpm typecheck`: exit 0. `pnpm lint`: exit 0.
