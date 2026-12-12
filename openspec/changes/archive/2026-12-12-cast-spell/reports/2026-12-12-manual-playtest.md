# Manual Playtest Report (2026-12-12)

## Command

```bash
npx tsx /tmp/opencode/playtest-cast-spell2.ts
```

## Output

```
Before cast: activeId=player activeAp=6
After cast: activeId=player activeAp=3
Unknown spell: ok=false error=spell-not-known
```

## Steps

1. Start a 3x3 combat with a player (id `player`) that knows `spell-strike` and an enemy.
2. Print the active combatant's AP before casting.
3. Call `castSpell(state, 'spell-strike')`.
4. Print the active combatant's AP after the cast: it must drop by the spell's apCost (3), from 6 to 3.
5. Call `castSpell(state, 'spell-nope')` (not in the catalog): must return `{ ok: false, error: 'spell-not-known' }`.

## Verification Results

| Check | Expected | Actual | Result |
|-------|----------|--------|--------|
| Before cast: player activeAp | 6 | 6 | OK |
| After cast: player activeAp | 3 (6 - apCost 3) | 3 | OK |
| Unknown spell id | `{ ok: false, error: "spell-not-known" }` | same | OK |

## Conclusion

`castSpell` deducts the spell's apCost from the active combatant on success and rejects unknown spell ids with `spell-not-known`, matching the spec delta.
