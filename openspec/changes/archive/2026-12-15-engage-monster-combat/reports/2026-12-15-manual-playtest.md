# Manual Playtest Report: engage-monster-combat

## Command
```bash
npx tsx /tmp/manual-playtest.ts
```

## Test Results

### Test 1: Basic engagement
- **Input**: Player + 2 goblins on "forest" map with combat map "forest-combat-1"
- **Result**: ✓ PASS
- **CombatState**:
  - Round: 1
  - Active combatant: player-1
  - Player AP: 6, MP: 3 (base values)
  - Goblin 1 AP: 0, MP: 0
  - Goblin 2 AP: 0, MP: 0

### Test 2: Collision-aware player spawn
- **Input**: First team A spawn {1,1} blocked by collision, second spawn {1,2} available
- **Result**: ✓ PASS
- Player successfully placed on first free spawn

### Test 3: Enemy id order (UTF-16)
- **Input**: Two enemies with ids 'a' and 'b', added in reverse order [e2, e1]
- **Result**: ✓ PASS
- Enemy 'a' (UTF-16 first) gets first team B spawn
- Enemy 'b' gets second team B spawn

### Test 4: Error - monster group not found
- **Input**: Unknown monster group id
- **Result**: ✓ PASS
- Error: "monster-group-not-found"

### Test 5: Error - no combat map
- **Input**: Registry only has overworld maps, no combat maps
- **Result**: ✓ PASS
- Error: "no-combat-map"

## Summary
All manual playtests pass. The `engageMonster` function correctly:
1. Transitions from overworld to combat state
2. Selects appropriate combat map via prefix match
3. Places player on first free team A spawn (collision-aware)
4. Places enemies on team B spawns in UTF-16 id order
5. Returns proper error envelopes for failure cases
6. Initializes CombatState with round=1, correct AP/MP values
