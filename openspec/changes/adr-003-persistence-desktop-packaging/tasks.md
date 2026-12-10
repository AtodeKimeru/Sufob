# Tasks

Change: `adr-003-persistence-desktop-packaging` (SUF-22). Docs-only: `.openspec.yaml` sets `skip_specs: true`. Design: `design.md` D1 to D6, follow-up slices S1 to S11, and the ADR-000 and ADR-001 status wording.

## 0. Feature branch

- [x] 0.1 Work on `feature/SUF-22-adr-003-persistence`, created from `origin/main` 76757ec in a separate worktree. Verified: `git branch --show-current` prints that name. The baseline `pnpm verify` passed (7 files, 144/144 tests, 12 probe OK lines), and `pnpm spec:validate` passed 5/5 (`reports/2026-12-05-baseline.md`).

## 1. Follow-up cards

- [x] 1.1 spec-driven-dev creates one SUF Tarea for each slice S1 to S11 in `design.md`. Each card states the slice's owner, what it depends on, and its spec delta capability. The S3 card includes the `packages/persistence/**` grant for kernel-developer. The S8 card includes the `character-creation` grant for world-progression-designer, covering `fixtures/kernel/character-creation.json`. Verify: each card key is listed with its slice in `reports/2026-12-05-follow-up-cards.md`.

## 2. ADR-003

- [x] 2.1 simulation-architect writes `docs/adr/ADR-003-persistence-desktop-packaging.md` from `design.md`, following the ADR format in `docs/openspec-tasks-mandatory-steps.md` Step 8 (status, context, decision, alternatives, consequences, follow-up tasks). Header fields: Status (Accepted), Date, Owner (simulation-architect), Jira (SUF-22), Supersedes (none), Related (`docs/prd/scope-mvp.md` §2 and §4 items 1-2, `docs/prd/sufob-mvp.md` FR-6 and FR-18, ADR-000, ADR-001, ADR-002). Verify: the file exists, and its header has those six fields.
- [x] 2.2 Check the ADR content against the proposal's acceptance list:
  - one persistence mechanism (IndexedDB), with rejected alternatives;
  - the browser-only MVP decision, with the deferred wrappers and reopen criteria;
  - the save port (D2), the envelope and version policy (D3), the slot and triggers (D4), and the failure codes (D5);
  - R8's status (D6);
  - each follow-up slice with the SUF key from 1.1.

  Verify: spec-driven-dev records the check, item by item, in `reports/2026-12-05-adr-content-check.md`.

## 3. Status wording in ADR-000 and ADR-001

- [x] 3.1 simulation-architect applies the six replacements in `design.md` § "Status wording in ADR-000 and ADR-001": ADR-000 line 8, and ADR-001 lines 8, 12, 76, 89 and 109. Verify: `grep -rn "ADR-003" docs/adr` shows no "(open)", "ADR-003 is open" or "ADR-003 chooses". `git diff --stat origin/main -- docs/adr` shows only ADR-000, ADR-001 and the new ADR-003.

## 4. Gate

- [x] 4.1 Run `pnpm verify` twice in a row. Both runs must exit 0. `format:check` covers the new and edited markdown, and the chain ends with `check:boundaries`. Verify: both summaries (exit code, test counts, probe OK lines) are in `reports/2026-12-05-verify.md`.
- [x] 4.2 Run `pnpm spec:validate`. Verify: the totals line is in `reports/2026-12-05-verify.md`.
- [x] 4.3 Record the boundary probe lines from the 4.1 runs. Verify: `reports/2026-12-05-boundary-probes.md` lists the OK lines and their count.

## 5. Adversarial review

- [ ] 5.1 spec-driven-dev launches adversarial-reviewer with the commit range and the change name. The review must check:
  - the ADR against ADR-000 §2.5 and §2.8, ADR-001 §2.5 and R8, and ADR-002 D7;
  - that the ADR matches `design.md`;
  - two browser claims against current documentation: Safari's 7-day eviction of script-writable storage (D1, D6), and support for IndexedDB `durability: "strict"` (D1).

  Verify: `reports/2026-12-05-adversarial-review.md` lists every finding. Each one is either fixed in `design.md` and the ADR, or accepted by the user, with the acceptance recorded.

## Deviations

| Step | Status | Reason |
| --- | --- | --- |
| 1 (spec delta and fixtures) | N/A | Docs-only change with `skip_specs: true`. The save requirements and fixtures land in slice S1 (`kernel-contract`). ADR-002 followed the same pattern |
| 2 (failing tests) | N/A | No code or rule is implemented |
| 3 (test review) | N/A | No test changes |
| 7 (manual playtest) | N/A | Nothing playable changes |
| 8 (documentation) | Covered by groups 2 and 3 | The ADR is the documentation. The PRD's open-question entries (`docs/prd/scope-mvp.md` §2 and §4, `docs/prd/sufob-mvp.md` tech-stack table) stay stale: no agent owns `docs/prd/**`, so they are reported to the user instead of edited |
| design.md authorship | Assembled by spec-driven-dev | simulation-architect's runs failed when asked for the whole design at once. It returned each section as text, and spec-driven-dev assembled the sections without changing their content. Owner decisions from the user were merged afterwards. Details: `reports/2026-12-05-design-delegation.md` |
| `openspec-propose` step 2 | Fallback command | `openspec instructions create --json` failed (`Missing required option --change`, CLI 2.0.0). Following the skill's fallback, `openspec context --json` was used for the root check |
| Roster grants | Out of SUF-22 | The `packages/persistence` and `character-creation` grants (user decisions, 2026-12-05) land in the S3 and S8 cards, so SUF-22 edits no `.opencode/agents/**` file |

## Workflow follow-up

- Archive with `openspec-archive-change`. There is no delta to sync (`skip_specs`). Record the `mkdir -p` plus `git mv` substitution in `reports/YYYY-MM-DD-archive.md`.
- Commit with explicit `git add <path>`, using a conventional message with SUF-22. Fetch and merge `origin/main` before pushing, and push without force.
- Open the PR, comment the PR link on SUF-22, and move the card to Revisar. Move it to Listo after merge.
- Tell the user which PRD entries are now stale (no owner for `docs/prd/**`).
