# Adversarial review (SUF-11, combat-grid-board)

Reviewer: adversarial-reviewer, three rounds in one session. The reviewer had no shell access, so it reviewed by reading files; spec-driven-dev ran every gate command.

## Round 1

| Finding | Severity | Resolution |
|---|---|---|
| B1: D7 did not list `CombatBoardResult` and `CombatantOnBoard` | Blocking | Closed. D7 lists every exported type (T3) |
| B2: validation order not pinned; `reject-non-integer-width` did not isolate its rule | Blocking | Closed. Closed error-code unions, exact-code asserts, multi-failure order cases, length 9 (T3) |
| B3: gate file `scripts/check-boundaries.mjs` edited | Blocking | Closed by committing the gate fix separately from the kernel work, with a SUF-11 message |
| N1: cloned or hand-built boards; boards not save-safe | Non-blocking | Closed. Design D4a plus scenarios (T3) |
| N2: empty combatant id accepted | Non-blocking | Closed. `invalid-combatant-id` (D4b, T3) |
| N3: REMOVED delta headings still resolve | Non-blocking | Deferred to SUF-23, accepted by the user on 2026-12-05 |
| H1: DOM probe matches any output containing `document` | Non-blocking | Deferred to SUF-23, accepted by the user on 2026-12-05 |
| H2: lint probe matches any output containing `no-restricted-syntax` | Non-blocking | Deferred to SUF-23, accepted by the user on 2026-12-05 |

## Round 2

| Finding | Severity | Resolution |
|---|---|---|
| NB1: R2 spawn-sort scenario asserted the wrong order | Blocking | Closed. Scenario removed; R2 is type-level only (T4) |
| NB2: R2 had no test of kernel code | Blocking | Closed. Option (a): type-level requirement and a `@ts-expect-error` test (T4) |
| NN1: R1 spec values missing from fixtures | Non-blocking | Closed. Three `board.json` cases |
| NN2: design note described a comparator the code does not use | Non-blocking | Closed. Note reworded |
| NN3: `Exit` not exported | Non-blocking | Closed. Added to D7 and `index.ts` |
| NN4: no non-integer height case | Non-blocking | Closed. `reject-non-integer-height` |
| NN5: deviation table incomplete | Non-blocking | Closed. Two rows added to `tasks.md` |
| NN6: T1 red state did not prove the code was missing | Non-blocking | Accepted as a recorded gap in `2026-12-05-failing-tests.md` |

## Round 3

No new blocking findings. The reviewer asked whether the `@ts-expect-error` test is typechecked at all. Checked by spec-driven-dev: `tsc -p packages/kernel/tsconfig.test.json --listFilesOnly` includes `packages/kernel/test/grid-cell.test.ts`, and `pnpm typecheck` runs that project. An unused `@ts-expect-error` is a compile error, so the test is enforced.
