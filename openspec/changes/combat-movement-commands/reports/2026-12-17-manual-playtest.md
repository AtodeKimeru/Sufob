# Manual Playtest Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17
**Type:** headless simulated fight (no human at the keyboard required). Playwright E2E is not run because Playwright is not configured in this repo (no `playwright.config.*`, no browser-test dependency). This deviation is recorded in `tasks.md` for user acceptance.

**Command (reproducible from the repository root):**

```
npx tsx openspec/changes/combat-movement-commands/scripts/playtest-view-movement.mts
```

The script is committed at `openspec/changes/combat-movement-commands/scripts/playtest-view-movement.mts` and imports the view modules by relative path and the kernel through the same entry point the view uses.

## Output

```
Active cell: { x: 1, y: 2 }
MP: 3 maxMp: 3 reachable: 17
Preview target: { x: 1, y: 0 } previewPath: [ { x: 1, y: 1 }, { x: 1, y: 0 } ] cost: 2
Two-click step 1: cell { x: 1, y: 0 } command: null
Two-click step 2: command: { kind: 'move', path: [ { x: 1, y: 1 }, { x: 1, y: 0 } ] }
After two-click move: MP 1 cell { x: 1, y: 0 } log: [
  {
    seq: 1,
    kind: 'move',
    text: 'Player moves: Player MP 3 → 1 · path (1,1)→(1,0) · cost 2 MP'
  }
]
Click-drag move: path [ { x: 1, y: 1 } ] MP 2 log: [
  {
    seq: 1,
    kind: 'move',
    text: 'Player moves: Player MP 3 → 2 · path (1,1) · cost 1 MP'
  }
]
Over-budget drag (length 4, MP 3): command: null
Unreachable preview target: path [] cost 0
Unreachable confirm command: null
Invalid move error: invalid-path state unchanged: true log: [
  {
    seq: 1,
    kind: 'error',
    text: 'Player moves rejected: invalid-path'
  }
]
Enemy-turn active combatant: enemy-1
Move on enemy turn: not-active-combatant-turn state unchanged: true
End turn outcome: ongoing logs:
  turn:Player ends their turn: Goblin AP 0 → 6 · Goblin's turn
  cast:Goblin acts: Player HP 10 → 6 · Goblin AP 6 → 3
  turn:Turn ends: Player's turn · Round 2
VIEW MOVEMENT PLAYTEST PASSED
```

## What was verified

1. View model exposes `mp: 3`, `maxMp: 3`, a 17-cell reachable set, and a 2-step A* preview path with `previewMpCost: 2`.
2. Two-click selection: first click returns no command; second click on the same target emits a `move` command with the previewed path; the loop spends 2 MP (3 → 1), moves the player `(1,2) → (1,0)`, leaves `character.currentMp` at 3, and appends a move log entry containing the path and MP cost (`Player moves: Player MP 3 → 1 · path (1,1)→(1,0) · cost 2 MP`).
3. Click-drag selection: release with a one-step dragged path emits a one-step `move`; the loop spends 1 MP (3 → 2) and logs `Player moves: Player MP 3 → 2 · path (1,1) · cost 1 MP`.
4. Over-budget drag (contiguous reachable path of length 4 with `currentMp: 3`) returns `command: null`.
5. Unreachable preview target `(5,5)` yields `previewPath: []`, `previewMpCost: 0`, and confirming it returns `command: null`.
6. Invalid move to the blocked pillar `(2,2)`: the loop returns `invalid-path`, leaves the state reference unchanged, and appends an `error` log entry.
7. A move while an enemy is active (`enemy-1`) is rejected with `not-active-combatant-turn` and leaves the state unchanged.
8. Ending the turn still runs the enemy AI turn and returns control to the player on round 2.

**Note:** the view entry point (`main.tsx`) wiring (pointermove/pointerup drag state, boot reachable overlay, spell-selected guard) is not DOM-executed here; its behavior is covered by the canvas controller unit tests (`pointermove`/`pointerup` forwarding and overlay z-order) and by typecheck; browser-level PixiJS rendering is not run headlessly.
