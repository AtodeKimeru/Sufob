# Proposal

## Why

The `startCombat` function has a bug in how it initializes combatant MP. Per the kernel-contract spec (line 307), `startCombat` must set each combatant's `currentMp` from their `character.currentMp` value, then override the player's `currentMp` to 3. Currently, the player's MP is set directly to `BASE_MP` (3) without first syncing from the character sheet. This violates the spec and could cause issues for the view layer which needs to read the character sheet to determine initial MP for verification purposes.

## What Changes

- Fix `startCombat` to sync player's `currentMp` from `player.character.currentMp` before overriding to `BASE_MP` (3)
- Add test fixture verifying initial MP matches character sheet values

## Capabilities

### Modified Capabilities
- `openspec/specs/kernel-contract/spec.md`: No changes needed - the existing spec at line 307 already requires proper MP sync behavior. This change implements the spec correctly.

## Impact

- **Code**: `packages/kernel/src/combat/start-combat.ts` - the player combatant initialization
- **Tests**: New fixture or updated fixture to verify MP sync from character sheet