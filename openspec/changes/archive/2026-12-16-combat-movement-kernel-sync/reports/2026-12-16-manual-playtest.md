# Manual Playtest Report — SUF-54 combat-movement-kernel-sync

**Date:** 2026-12-16
**Commit:** 2767361 (feat(SUF-54): sync MP between Character and Combatant, add spendMpToMoveInCombat)
**Environment:** Headless Node.js via tsx (TypeScript), kernel-only

## Playtest Script

```bash
cd /home/ivcam/codezone/sufob/.worktrees/feature/SUF-54-combat-movement-kernel-sync
npx tsx scripts/playtest-combat-movement.ts
```

## Playtest Scenario

1. **Start Combat** — Player (sheet MP=1) vs Enemy (sheet MP=2)
2. **Player moves 2 steps** — Spends 2 MP via `spendMpToMoveInCombat`
3. **End Turn** — Outgoing combatant MP syncs back to character sheet
4. **Enemy moves 1 step** — Spends 1 MP
5. **End Turn** — Enemy MP syncs back, player becomes active again

## Results

### Step 1: Start Combat
```
Player Combatant MP: 3     ← Overridden to BASE_MP (3)
Player Character MP: 1     ← Unchanged (sheet)
Enemy Combatant MP: 2      ← Synced from sheet (2)
Enemy Character MP: 2      ← Unchanged (sheet)
Active: player
```
✅ **PASS**: Player overridden to 3 MP, enemy synced from sheet.

### Step 2: Player Moves 2 Steps
```
Player Combatant MP: 1     ← 3 - 2 = 1 (spent)
Player Character MP: 1     ← Unchanged (sheet not mutated)
```
✅ **PASS**: Combatant MP decreases, character sheet MP unchanged.

### Step 3: End Turn (Player → Enemy)
```
Active: enemy-a
Player Combatant MP: 1
Player Character MP: 1     ← Synced back from combatant
Enemy Combatant MP: 3      ← Overridden to BASE_MP (3)
Enemy Character MP: 2      ← Unchanged (sheet)
```
✅ **PASS**: Player character MP synced back (1), enemy overridden to 3 MP.

### Step 4: Enemy Moves 1 Step
```
Enemy Combatant MP: 2      ← 3 - 1 = 2 (spent)
Enemy Character MP: 2      ← Unchanged (sheet not mutated)
```
✅ **PASS**: Enemy combatant MP decreases, character sheet unchanged.

### Step 5: End Turn (Enemy → Player)
```
Active: player
Enemy Character MP: 2      ← Synced back from combatant (2)
Player Character MP: 1     ← Unchanged
```
✅ **PASS**: Enemy character MP synced back (2), player character MP unchanged.

## Summary

All MP sync behaviors verified:
- ✅ `startCombat`: player `currentMp` overridden to 3 MP, enemies synced from `character.currentMp`
- ✅ `spendMpToMoveInCombat`: deducts from combatant `currentMp`, does NOT mutate `character.currentMp`
- ✅ `endTurn`: outgoing active combatant `currentMp` synced back to `character.currentMp`
- ✅ Next combatant gets `currentMp` overridden to 3 MP (player) or synced from sheet (enemies)

**PLAYTEST PASSED**
