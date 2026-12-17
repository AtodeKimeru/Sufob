# Manual Playtest Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17
**Type:** headless simulated fight (no human at the keyboard required). Playwright E2E is not run because Playwright is not installed in this repo.

**Command:** `npx tsx packages/view/.tmp-playtest-view-movement.mts` (temporary script importing `createFightSetup`, `buildHudViewModel`, `mapPointer`, `applyCommand` and the orthogonal projection from `packages/view/src`; removed after the run).

## Output

```
Active cell: { x: 1, y: 2 }
MP: 3 maxMp: 3 reachable: 17
Preview target: { x: 1, y: 0 } previewPath: [ { x: 1, y: 1 }, { x: 1, y: 0 } ] cost: 2
Two-click step 1: cell { x: 1, y: 0 } command: null
Two-click step 2: command: { kind: 'move', path: [ { x: 1, y: 1 }, { x: 1, y: 0 } ] }
After two-click move: MP 1 cell { x: 1, y: 0 } log: [ { seq: 1, kind: 'move', text: 'Player moves: Player MP 3 → 1' } ]
Click-drag move: path [ { x: 1, y: 1 } ] MP 2 log: [ { seq: 1, kind: 'move', text: 'Player moves: Player MP 3 → 2' } ]
Invalid move error: invalid-path state unchanged: true log: [
  {
    seq: 1,
    kind: 'error',
    text: 'Player moves rejected: invalid-path'
  }
]
Move on enemy turn: not-active-combatant-turn state unchanged: true
End turn outcome: ongoing logs: [
  "turn:Player ends their turn: Goblin AP 0 → 6 · Goblin's turn",
  'cast:Goblin acts: Player HP 10 → 6 · Goblin AP 6 → 3',
  "turn:Turn ends: Player's turn · Round 2"
]
VIEW MOVEMENT PLAYTEST PASSED
```

## What was verified

1. View model exposes `mp: 3`, `maxMp: 3`, a 17-cell reachable set, and a 2-step A* preview path with `previewMpCost: 2`.
2. Two-click selection: first click returns no command; second click on the same target emits a `move` command with the previewed path; the loop spends 2 MP (3 → 1), moves the player to the target, leaves `character.currentMp` at 3, and appends a `move` log entry.
3. Click-drag selection: press on the active cell returns no command; release after one adjacent step emits a one-step `move`; the loop spends 1 MP (3 → 2) and logs the move.
4. Invalid move returns `invalid-path`, leaves the state reference unchanged, and appends an `error` log entry.
5. A move while an enemy is active is rejected with `not-active-combatant-turn` and leaves the state unchanged.
6. Ending the turn still runs the enemy AI turn and returns control to the player on round 2.
