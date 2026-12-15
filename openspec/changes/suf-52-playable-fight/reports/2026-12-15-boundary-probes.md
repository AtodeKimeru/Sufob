# Boundary probes — SUF-52 (`suf-52-playable-fight`)

Date: 2026-12-15. Branch: `feature/SUF-52-playable-fight`.

## `node scripts/check-boundaries.mjs`

Exit code: **0**.

- All 12 `fixtures/combat/*.json` anchors resolve, including the four new ones:
  `damage.json`, `victory.json`, `enemy-ai.json`, `enemy-ai-events.json`. Their `spec`
  anchors resolve against the non-archived change delta
  `openspec/changes/suf-52-playable-fight/specs/kernel-contract/spec.md`.
- Kernel import probes pass: no `packages/kernel/src/**` file imports a view/DOM/React
  module.

## Independent grep probe of the kernel sources

Command:

```
grep -rnE "from ['\"](react|react-dom|pixi\.js)|window\.|document\.|Math\.random|Date\.now|setTimeout" packages/kernel/src/
```

Result: **no matches**. The kernel additions in this change
(`spell-damage.ts`, `evaluate-combat.ts`, `enemy-ai.ts`, `cast-spell.ts`,
`types.ts`, barrels) stay pure, deterministic and environment-free.

## Determinism notes

- Damage is a frozen integer table (`getSpellDamage`), no rounding, clamped at 0.
- `evaluateCombat` is total and order-independent (player-loss precedence).
- `runEnemyTurn` tie-breaks by UTF-16 code-unit comparison of ids, never `localeCompare`.
- No clock, randomness or timers in any kernel or view pure module.
