# Manual Playtest Report (2026-12-11)

## Command

```bash
npx tsx scripts/playtest-spell-unlocks.ts
```

## Output

```
=== SUF-12 Headless Playtest ===

Step 1: Create a character
Character created: Aeliana
Initial spells: [ 'spell-strike' ]
Initial level: 1

Step 2: Award XP to level 9
After awarding 3600 XP:
Level: 9
Spells: [
  'spell-strike',
  'spell-spark',
  'spell-mend',
  'spell-shove',
  'spell-burst'
]

Step 3: Query known spells
Known spells (in catalog order):
  - spell-strike: Strike (3 AP)
  - spell-spark: Spark (3 AP)
  - spell-mend: Mend (4 AP)
  - spell-shove: Shove (2 AP)
  - spell-burst: Burst (4 AP)

=== Verification ===
✓ Output matches expected 5 known spells in catalog order
✓ All spell IDs present: spell-strike, spell-spark, spell-mend, spell-shove, spell-burst
✓ All AP costs correct: 3, 3, 4, 2, 4
```

## Verification Results

| Check | Expected | Actual | Result |
|-------|----------|--------|--------|
| Character creation seeds `spell-strike` | `["spell-strike"]` | `["spell-strike"]` | ✓ |
| Award XP to level 9 unlocks all 5 spells | All 5 catalog spells | All 5 catalog spells | ✓ |
| Spells in catalog order | strike, spark, mend, shove, burst | strike, spark, mend, shove, burst | ✓ |
| `listKnownSpells` returns `{id, name, apCost}` | Correct objects | Correct objects | ✓ |
| AP costs: 3, 3, 4, 2, 4 | 3, 3, 4, 2, 4 | 3, 3, 4, 2, 4 | ✓ |

## Conclusion

All 5 known spells appear in catalog order with correct AP costs after awarding XP from level 1 to level 9. The spell unlock logic works correctly.
