# Design

## Context

The `startCombat` function in `packages/kernel/src/combat/start-combat.ts` currently sets the player's `currentMp` directly to `BASE_MP` (3) without first syncing from `character.currentMp`. Per the kernel-contract spec (requirement at `openspec/specs/kernel-contract/spec.md#combat-initialization-startcombat`), `startCombat` SHALL set each combatant's `currentMp` from `character.currentMp` first, then override only the player's `currentMp` to 3.

See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**
- Sync player's `currentMp` from `player.character.currentMp` before overriding to `BASE_MP` (3)
- Keep enemies' `currentMp` synced from `character.currentMp` unchanged (already correct)
- Match existing fixture expectations in `fixtures/combat/start-combat-mp-sync.json`
- No change to `Combatant` type shape or `Character` type shape

**Non-Goals:**
- No changes to the kernel-contract spec (skip_specs set; requirement already exists)
- No changes to fixture structure or envelope
- No changes to other combat commands

## Decisions

**Fix player combatant initialization** (in `start-combat.ts`, lines 108-113):
- Change `currentMp: BASE_MP` to `currentMp: player.character.currentMp` followed by an explicit override to `BASE_MP`
- Rationale: This makes the two-step behavior explicit and matches the normative requirement at line 307. The alternative of directly setting `BASE_MP` was rejected because it skips the sync step required by the spec.

**Enemy combatant initialization**: no change needed — already correctly set to `e.character.currentMp`.

## Risks / Trade-offs

[Risk] The view layer may read `characterCurrentMp` through the harness projection for MP bookkeeping during combat.
→ Mitigation: The projection (`combat-harness.ts`) already extracts `character.currentMp` as `characterCurrentMp`; this value is unchanged by the fix.

[Risk] Existing test expectations in the first scenario of the spec (line 313) say enemy `currentMp` is 0, which contradicts line 403 (enemy MP synced from character sheet).
→ Mitigation: Line 307 is normative; line 313 is an underspecified scenario. Line 403 and the fixture both confirm enemy MP is synced. The first scenario's `currentMp: 0` reading assumes the enemy's character has `currentMp: 0` as given — this is consistent.

## Migration Plan

None. This is a bug fix within a single function in a single package.

## Open Questions

None.