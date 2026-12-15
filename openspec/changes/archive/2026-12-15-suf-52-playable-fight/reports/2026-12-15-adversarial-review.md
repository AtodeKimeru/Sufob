# Adversarial review fixes — SUF-52 (`suf-52-playable-fight`)

Date: 2026-12-15. Branch: `feature/SUF-52-playable-fight`.

## Blocking fixes applied

### 1. `spell-damage.ts`: TODO sync with catalog
Added explicit TODO comment documenting that the `SPELL_DAMAGE` table must be kept in sync with `packages/kernel/src/spells/catalog.ts` until the `combat-rules` change replaces this placeholder.

### 2. `cast-spell.ts`: no-target path branch
Added explicit early-return branch for `targetId === undefined` to avoid type-narrowing issue on `target` variable. The no-target path now returns a new CombatState with only the active combatant's AP spent, no HP changes (behavioral byte-for-byte compatible with pre-SUF-52).

### 3. `combat-damage.test.ts`: no-target behavioral test
Added test `"no-target cast is behaviorally byte-for-byte compatible (AP deducted, no HP changes, values preserved)"` asserting AP deducted, HP unchanged, and input state not mutated.

### 4. `CanvasController.ts`: removed deprecated `hitArea`
Removed `app.stage.hitArea = app.screen;` (PixiJS v8 deprecated). `app.stage.eventMode = 'static'` is sufficient for pointer events on the entire stage. Documented in class JSDoc that `destroy()` is terminal and controller cannot be re-mounted.

### 5. `game-loop.ts`: fixed double-endTurn bug
**Critical fix.** The enemy phase previously called `endTurn` after every `runEnemyTurn` return, but `runEnemyTurn` itself calls `endTurn` internally when the enemy has no affordable spell. This caused a double-advance when multiple enemies exist and one cannot act.

**Fix:** The game loop now checks if `runEnemyTurn` emitted a `turn-end` event. If yes, the turn was already ended inside the kernel; if no (enemy cast a spell), the game loop calls `endTurn` manually to advance to the next combatant.

Added `turnWasEnded(events)` helper that scans for `type === 'turn-end'`.

---

## Gate verification (post-fixes)

All three consecutive `pnpm verify` runs pass:
- Run 1 (pre-fixes): exit 0, 410 tests
- Run 2 (post-fixes round 1): exit 0, 411 tests
- Run 3 (post-fixes round 2): exit 0, 411 tests
- Run 4 (final): exit 0, 411 tests

`pnpm spec:validate`: exit 0, change `suf-52-playable-fight` valid.
`check-boundaries`: exit 0, all 12 combat fixture anchors resolve.

Headless scripted fight reaches `player-win` in 4 iterations with correct log entries.