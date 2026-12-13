# Step 7 Manual Playtest Report

**Change:** `2026-12-12-suf-7-equip-unequip-items` (Jira SUF-7)
**Date:** 2026-12-12
**Command:** `npx tsx packages/kernel/test/suf-7-playtest.ts` (headless, temporary script; not committed)
**Exit code:** 0

## Played sequence

| Step | Action | equipment after | inventory after | effective stats after |
|------|--------|-----------------|-----------------|----------------------|
| 1 | `createCharacter("SufoTest")` | `{}` | `[]` | attack=10 defense=10 speed=10 maxHp=10 maxMp=3 currentHp=10 currentMp=3 |
| 2 | add loot `['item-sword','item-vest','item-ring','item-staff']` | `{}` | `["item-sword","item-vest","item-ring","item-staff"]` | base unchanged |
| 3 | equip `item-vest` into `armor` | `{"armor":"item-vest"}` | `["item-sword","item-ring","item-staff"]` | attack=10 defense=13 speed=10 maxHp=15 maxMp=3 currentHp=10 currentMp=3 |
| 4 | equip `item-sword` into `weapon` | `{"armor":"item-vest","weapon":"item-sword"}` | `["item-ring","item-staff"]` | attack=14 defense=13 speed=10 maxHp=15 maxMp=3 currentHp=10 currentMp=3 |
| 5 | equip `item-staff` over `item-sword` | `{"armor":"item-vest","weapon":"item-staff"}` | `["item-ring","item-sword"]` | attack=12 defense=13 speed=11 maxHp=15 maxMp=3 currentHp=10 currentMp=3 |
| 6 | unequip `armor` slot | `{"weapon":"item-staff"}` | `["item-ring","item-sword","item-vest"]` | attack=12 defense=10 speed=11 maxHp=10 maxMp=3 currentHp=10 currentMp=3 |

## Verification against spec scenarios

- **Displaced id appended last:** Step 5 replaces `item-sword` with `item-staff` in `weapon`; `item-sword` is appended to the end of `inventory` → `["item-ring","item-sword"]`. ✓
- **Unequip deletes slot key:** Step 6 removes `armor` from `equipment`; `item-vest` is appended last → `["item-ring","item-sword","item-vest"]`. ✓
- **Effective stats summed in slot order:** Step 5 effective attack = base 10 + item-staff attack 2 = 12; Step 6 effective defense = base 10 (item-vest removed) = 10. ✓
- **No input mutation:** each step returns a new character; prior steps' references unchanged (asserted by `equipment-purity.json`). ✓
- **No view change:** Playwright is N/A because `packages/view/**` does not change. ✓

## Conclusion

The printed sequence matches the spec scenarios step for step, including the displaced id appended last. Playtest recorded; temporary script removed from the tree.
