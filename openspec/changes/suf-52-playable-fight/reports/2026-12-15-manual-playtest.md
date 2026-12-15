# Manual playtest — SUF-52 (`suf-52-playable-fight`)

Date: 2026-12-15. Branch: `feature/SUF-52-playable-fight`.

## Limitation of this environment

The orchestrating agent has no browser and no display, so it cannot click through the
PixiJS canvas. This report therefore records (a) a headless scripted fight driven through
the **view's own** `applyCommand` game loop — the same transition the UI calls — and (b) a
production bundle smoke test. The human click-through is the remaining step for the user:
`pnpm --filter @sufob/view dev`, open the served URL, click a spell, click the goblin,
press `E`/`Space` to end the turn.

## Headless scripted fight (view game loop)

Setup used `createFightSetup()` from `packages/view/src/game/fight-setup.ts`
(6×6 arena, player 10 HP / 6 AP / 3 MP at `(1,2)` with `spell-strike` + `spell-shove`,
goblin 10 HP at `(4,3)` with `spell-strike`). The loop cast `spell-strike` at the goblin
while affordable and sent `endTurn` otherwise.

```
[start] round=1 active=player-1 :: player-1: hp=10/10 ap=6 mp=3 | enemy-1: hp=10/10 ap=0 mp=0
  -> sent castSpell spell-strike
[after] round=1 active=player-1 :: player-1: hp=10/10 ap=3 mp=3 | enemy-1: hp=6/10 ap=0 mp=0
  -> sent castSpell spell-strike
[after] round=1 active=player-1 :: player-1: hp=10/10 ap=0 mp=3 | enemy-1: hp=2/10 ap=0 mp=0
  -> sent endTurn
[after] round=2 active=player-1 :: player-1: hp=6/10 ap=6 mp=3 | enemy-1: hp=2/10 ap=3 mp=3
  -> sent castSpell spell-strike
[after] round=2 active=player-1 :: player-1: hp=6/10 ap=3 mp=3 | enemy-1: hp=0/10 ap=3 mp=3

=== COMBAT LOG ===
  [cast] Player casts spell-strike: Goblin HP 10 → 6 · Player AP 6 → 3
  [cast] Player casts spell-strike: Goblin HP 6 → 2 · Player AP 3 → 0
  [turn] Player ends their turn: Goblin AP 0 → 6 · Goblin's turn
  [cast] Goblin acts: Player HP 10 → 6 · Goblin AP 6 → 3
  [turn] Turn ends: Player AP 0 → 6 · Player's turn · Round 2
  [cast] Player casts spell-strike: Goblin HP 2 → 0 · Player AP 6 → 3
  [outcome] Victory

=== OUTCOME === player-win (iterations=4)
```

Observed behavior, all consistent with the `combat-view` delta:

- A cast deducts AP and applies the fixed damage (4 for `spell-strike`).
- Ending the turn refreshes the goblin (0 → 6 AP) and the enemy AI acts automatically,
  hitting the player for 4 (10 → 6).
- The round increments only on wraparound (round 2 at the goblin's turn end).
- The fight terminates with `player-win` and a `Victory` log entry; no kernel error was
  surfaced (`result.error` stayed null throughout).
- Every applied kernel action produced exactly one log entry.

## Bundle smoke

`pnpm build` (the `packages/view` `vite build`) exits 0 and emits
`dist/assets/index-CL4SgqWn.js` (528.23 kB, gzip 164.73 kB) plus `dist/index.html`.
The single `>500 kB` chunk warning comes from bundling PixiJS v8 and is not an error.

## Not covered by the agent

Human browser click-through (pointer picking, Pixi rendering fidelity, HUD layout,
`#hud-root` pointer-events behaviour). Recorded as a user step in the final report.
