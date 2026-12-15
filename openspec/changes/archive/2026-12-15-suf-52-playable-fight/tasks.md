# Tasks: Playable Combat Fight Test (SUF-52)

## Deviations

- **Step 0 (feature branch):** Branch `feature/SUF-52-playable-fight` is already created and checked out; this was done in the same session as the proposal, before this tasks.md was drafted. Reason: Jira card SUF-52 and branch were created at intake.
- **Step 1 (fixtures before code):** Fixtures were authored by `simulation-architect` during the design phase (before implementation code), not inline in the implementation slices. Reason: the kernel contract owner produced fixtures alongside the spec delta; implementation slices consume them.
- **Step 7 (manual playtest):** The agent cannot open a browser; the manual playtest is a headless scripted fight (kernel-only transition log) plus `pnpm --filter @sufob/view build` smoke. A human browser click-through is left to the user and noted in the report. Reason: view layer has no DOM/renderer in the agent's headless environment.

---

## 1. Fixtures and failing tests (Step 1 + Step 2)

- [x] 1.1 Confirm fixtures exist and cite resolvable spec anchors (authored by simulation-architect): `fixtures/combat/damage.json`, `fixtures/combat/victory.json`, `fixtures/combat/enemy-ai.json`, `fixtures/combat/enemy-ai-events.json`. Reason: fixture-first step, verify before wiring tests.
- [x] 1.2 Extend `packages/kernel/test/combat-harness.ts` per design D7: `castSpell` `targetId` in prelude and action; new `evaluate` action; new `enemyTurn` action with `{ ok, activeId, round, activeAp, combatants, events }` projection and `{ ok:false, error }`.
- [x] 1.3 Create `packages/kernel/test/combat-damage.test.ts`, `combat-victory.test.ts`, `combat-enemy-ai.test.ts` (fixture-driven). Run `pnpm test` and record the failing output in `reports/2026-12-15-failing-tests.md` showing the new tests fail for the right reason (functions/target not implemented). Do not proceed until the failure is the expected one.

## 2. Kernel Slice 1 — damage on cast (design D1, D2)

- [x] 2.1 Add `'invalid-target'` to `SpellCastError` in `packages/kernel/src/combat/types.ts`.
- [x] 2.2 Add the frozen fixed-damage lookup and pure `getSpellDamage(spellId)` in a combat module (strike 4, spark 3, shove 2, burst 6, mend 0, unknown 0).
- [x] 2.3 Extend `castSpell(state, spellId, targetId?)` in `packages/kernel/src/combat/cast-spell.ts` with validation order active → catalog → apCost → known → AP → target (`invalid-target`) → apply. No-target path unchanged. New combatants array; only active and target are new objects.
- [x] 2.4 Run `pnpm test -- combat-damage` green; confirm all existing 331 tests still pass.

## 3. Kernel Slice 2 — outcome evaluation (design D3)

- [x] 3.1 Add `CombatOutcome` type and implement `evaluateCombat(state)` in `packages/kernel/src/combat/evaluate-combat.ts` with player-loss precedence and vacuous player-win.
- [x] 3.2 Run `pnpm test -- combat-victory` green; confirm no regressions.

## 4. Kernel Slice 3 — enemy AI + events + exports (design D4, D5, D8)

- [x] 4.1 Add `CombatEvent` union and `EnemyTurnError`/`EnemyTurnResult` types.
- [x] 4.2 Implement `runEnemyTurn(state)` in `packages/kernel/src/combat/enemy-ai.ts`: `invalid-combat-state` → `not-enemy-turn` → no living opponent → `endTurn` error; else cast highest fixed-damage affordable known spell (tie lowest spell id) at the living `playerId` opponent; emit `spell-cast`/`damage`/`turn-end`/`combat-end` per D5.
- [x] 4.3 Run `pnpm test -- combat-enemy-ai` green.
- [x] 4.4 Export `castSpell`, `evaluateCombat`, `runEnemyTurn` and new types from `packages/kernel/src/combat/index.ts` and `packages/kernel/src/index.ts` (D8). Run `pnpm typecheck`.

## 5. Test review (Step 3)

- [x] 5.1 Review existing kernel tests affected by `castSpell`'s new optional param and new exports; update in the same change. If any test is deleted, record the reason in `reports/2026-12-15-test-review.md`. (No existing tests changed behavior; all 331 pre-existing cases pass unchanged. Harness extended additively.)

## 6. View Slice 4 — playable fight layer (design-view.md, combat-view delta)

- [x] 6.1 `projection.ts`: add `LAYER_ORDER`, `LayerName`, `zIndexFor(cell, layer)` to the `Projection` interface/impl; extend `test/projection.test.ts`.
- [x] 6.2 Pure modules: `canvas/snapshot.ts` (`buildCanvasSnapshot`, `tileCells`), `hud/view-model.ts` (`buildHudViewModel`), `input/commands.ts`, `input/InputMapper.ts` (`mapPointer`, `mapKey`), `game/log.ts`, `game/game-loop.ts` (`applyCommand`), `game/fight-setup.ts` (`createFightSetup`).
- [x] 6.3 Tests (`.ts` only, headless): `test/canvas-snapshot.test.ts`, `test/hud-view-model.test.ts`, `test/input-mapper.test.ts`, `test/game-loop.test.ts`. All `combat-view` scenarios covered.
- [x] 6.4 Renderer + HUD + wiring: `canvas/CanvasController.ts` (PixiJS v8 `Application`, one sortable `world` container, tiles + entity containers, async `mount`/`render`/`destroy`), `hud/HudRoot.tsx` + `RoundIndicator`/`CombatantPanel`/`SpellBar`/`CombatLog`/`OutcomeBanner`, `main.tsx` wiring, `index.html` styles. Consume `runEnemyTurn` events in the loop.
- [x] 6.5 Run `pnpm --filter @sufob/view build` and confirm it succeeds. (Deviation: the `view-developer` shell rejected every `--filter`/`pnpm exec` form, so `pnpm build` was used — the same `vite build` in `packages/view` with the same `dist` output. spec-driven-dev re-ran `pnpm build`: exit 0, `✓ built in 1.14s`. Recorded in `reports/2026-12-15-verify.md`.)

## 7. Gate (Step 4 + Step 5)

- [x] 7.1 Run `pnpm verify` twice consecutively; both must pass. Save output to `reports/2026-12-15-verify.md`.
- [x] 7.2 Run `pnpm spec:validate`; save to the same verify report.
- [x] 7.3 Run `pnpm check:boundaries` (kernel stays DOM-free; fixture spec anchors resolve against the change delta). Save to `reports/2026-12-15-boundary-probes.md`.

## 8. Adversarial review (Step 6)

- [x] 8.1 Launch `adversarial-reviewer` with the commit range and change name; record findings in `reports/2026-12-15-adversarial-review.md`. Blocking until fixed or accepted.

## 9. Manual playtest (Step 7)

- [x] 9.1 Run a headless scripted fight (kernel transition log) and record command + output in `reports/2026-12-15-manual-playtest.md`: start combat, player casts strike twice, enemy AI acts, repeat until a win/loss; and a `pnpm --filter @sufob/view build` smoke. Note the human browser click-through as the user's step.

## 10. Documentation (Step 8)

- [x] 10.1 No ADR needed (this is an MVP slice; full damage/range is deferred to `combat-rules`, recorded in `design.md`). Update `README` run instructions only if the dev-server step changed. Record "no doc change required" with reason in the archive report. (README run instructions unchanged: `pnpm install && pnpm verify` (gate) and `pnpm dev` (view dev server) already document the fight test; no new command was added.)
