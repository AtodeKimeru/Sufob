# Adversarial review (reconcile-grid-primitives, SUF-11)

Reviewer: adversarial-reviewer (no shell; reviewed by reading files). spec-driven-dev ran every command.

| Finding | Severity | Resolution |
|---|---|---|
| B-1: test-review report missing | Blocking | Closed. `reports/2026-12-05-test-review.md` written |
| B-2: merge commit bundled SUF-6 defect fixes (D5 to D7) | Blocking | Closed by user decision (2026-12-05): two commits. The merge commit holds only the grid conflict resolution (D1 to D4); a second commit holds D5 to D7 and the spec sync and archive. The gate fails at the merge commit because origin/main already failed it, and passes at the branch tip |
| NB-1: no test pins non-integer rejection in A*, reachable, movement | Non-blocking | Open. D1 now states the behavior change; tests not added in this change |
| NB-2: `"cellIndex": null` was an assertion never run | Non-blocking | Closed. Key removed from 7 out-of-bounds cases; D4 updated |
| NB-3: movement reports a non-integer cell as out of bounds | Non-blocking | Accepted. Matches the grid spec's definition of in-bounds |
| NB-4: `awardXp` copies fields by hand | Non-blocking | Not in scope; candidate for its own change |

Confirmed by the reviewer: SUF-11 validation order and error codes unchanged; REMOVED and MODIFIED deltas match canonical headings; MP carry-over consistent with `spendMpToMove`.

Checked by spec-driven-dev: no conflict markers remain; `git fetch` shows origin/main still at 051a230 (the merged commit) before committing.
