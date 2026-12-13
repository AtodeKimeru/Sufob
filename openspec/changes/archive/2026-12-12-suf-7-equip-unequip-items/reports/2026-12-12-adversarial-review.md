# Adversarial Review Report

**Change:** `2026-12-12-suf-7-equip-unequip-items` (Jira SUF-7)
**Commit range:** `1e4a4f2..HEAD` where HEAD = `188250a feat(kernel): implement equip/unequip/effective-stats operations (Refs: SUF-7)`
**Date:** 2026-12-12
**Reviewer:** adversarial-reviewer (read-only; report written to disk by orchestrator)

---

## Scope and change set

Verified via `git log --oneline 1e4a4f2..HEAD`:

- `1236c15` docs(openspec): propose SUF-7 equip and unequip items
- `cdb91d8` test(fixtures): add equipment fixtures and migrate progression character literals
- `65b2d8d` test(kernel): add failing test suites for equipment, effective stats, and character shape
- `389b92e` feat(kernel): add Character inventory field, narrow equipment slots
- `0db3306` feat(kernel): add frozen item catalog and item types
- `89aa303` test(kernel): fix lint issues in equipment test suites
- `188250a` feat(kernel): implement equip/unequip/effective-stats operations

All commits carry `(Refs: SUF-7)` conventional-commit refs.

---

## Findings

### F-1 · FIXED · (was blocking) Core equipment implementation committed into the change range

**Location:** `packages/kernel/src/equipment/{equip,unequip,effective-stats,types}.ts`; export block in `packages/kernel/src/index.ts`.

**Description:** At review start the four equipment source files were untracked and `git log -- packages/kernel/src/equipment/ 1e4a4f2..HEAD` was empty — the code under test was absent from the review range.

**Fix applied:** Commit `188250a` committed all four equipment source files plus `index.ts`, `catalog.ts`, `effective-stats.test.ts`, `tasks.md`, and both report files. Working tree is clean (`git status --porcelain` empty).

**Status:** Resolved — not blocking.

---

### Audit area: State-drift — verified no drift

**Equip immutability:** `equip.ts:51` `const newEquipment = { ...character.equipment }` (spread copy); line 47 `character.inventory.filter(...)` (new array); line 56-58 `...character` spread with `equipment: newEquipment, inventory: finalInventory`. Input `character.equipment` and `character.inventory` never reassigned. Matches `equipment-purity.json` cases `input-character-is-not-mutated` and `success-returns-a-new-equipment-map-and-inventory-array`, and `equip.json` `equip-does-not-mutate-the-input-character` (input projection unchanged, `resultsDeepEqual` true). ✓

**Unequip immutability:** `unequip.ts:33` spread copy, line 34 `delete` on the copy only; line 36 new array. Matches `unequip.json` `unequip-does-not-mutate-the-input-character`. ✓

**Base stats untouched:** `equip.ts`/`unequip.ts` spread `...character` preserving `attack`, `defense`, `speed`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, `level`, `experience`, `availableStatPoints`, `spells`, `vitality`. Matches `equip.json` `equip-leaves-every-other-field-untouched` and `unequip.json` `unequip-changes-no-base-stat-and-no-hp-or-mp-value`. ✓

**Effective stats is query-only:** `effective-stats.ts` never writes to `character`; `total` is a fresh object built from `EMPTY_STATS` and base reads. Clamp at lines 102-103 mutates only the local `total`. Matches `effective-stats-clamp.json` `clamping-is-a-query-only-projection` (input unchanged, `resultsDeepEqual` true on repeat). ✓

---

### Audit area: Boundary violations — verified no violations

**Kernel isolation:** `grep` over `packages/kernel/src` for `document`, `window`, `require(`, `process.`, `fs.`, `path.`, `crypto.`, `Math.random`, `Date.` found zero matches in the equip/unequip/effective-stats/catalog modules. `packages/kernel/src/grid/astar.ts:208` `path.unshift` is a local variable named `path`, not the node builtin import. `packages/view/**` untouched (`git diff 1e4a4f2..HEAD --stat -- packages/view/` empty). `pnpm check:boundaries` exit 0 (recorded in `2026-12-12-boundary-probes.md` and `2026-12-12-verify.md`). ✓

**Fixture ownership:** `fixtures/progression/**` (`equip`, `equip-replace`, `equip-rejections`, `unequip`, `effective-stats`, `effective-stats-clamp`, `item-catalog`) owned by world-progression-designer per tasks.md; `fixtures/kernel/**` (`equipment-result`, `equipment-purity`) owned by simulation-architect. Tests and source stay with kernel-developer. ✓

**Fixture `spec` references:** `equipment-purity.json:3` → `kernel-contract/spec.md#equip-and-unequip-purity`; `equipment-result.json:3` → `kernel-contract/spec.md#equip-and-unequip-result-envelope`; progression fixtures → `progression/spec.md#...`. The boundary-probes report confirms every fixture `spec` reference resolves. All reference `openspec/specs/...` (active main specs), not change-local paths that would break on archive. ✓

---

### Audit area: AGENTS.md deviations

**Conventional commits:** All 7 commits in range carry `(Refs: SUF-7)` and conventional prefixes (`feat`, `test`, `docs`). ✓

**No wildcard git adds:** Working tree clean; commits appear scoped (commit subjects name specific packages/files). Could not inspect the exact `git add` invocations (read-only), but commit granularity shows no `git add -A` bundling of unrelated changes. ✓

**Tests first (red run):** `65b2d8d` adds failing test suites before `188250a` implementation; `2026-12-12-failing-tests.md` records the red run (exit 1, "Cannot find module"). ✓

**Fixtures before implementation:** `cdb91d8` (fixtures) precedes `389b92e`/`0db3306` (source) and `188250a`. Fixtures cite canonical spec targets. ✓

**OpenSpec artifacts as source of truth:** `tasks.md` checkmarks marked `[x]` for completed steps; Step 6 (adversarial review) is now complete via this report. Deviation note at tasks.md:85 acknowledges design.md slice ordering relaxed. ✓

**English only:** All code, comments, docs, commit messages in English. ✓

**`tasks.md` checkmark vs reality — verified consistent:** Tasks 3.9/3.10 (validation order, displaced-id last, unequip delete/append), 3.11 (envelope & purity), 3.13 (effective stats clamp) all marked `[x]` and the code/fixtures/tests confirm them. Task 4.2 `spec:validate` "7 passed, 0 failed" is F-4 (unverified). Task 8.1 (ADR-003 amendment) is `[ ]` — correctly not claimed complete. No false `[x]` marks found. ✓

---

### What I could not check (and why)

- **`pnpm spec:validate` output:** Could not run it (read-only constraint — no mutating/test commands). The `7 passed, 0 failed` claim at `tasks.md:64` is therefore an unverified hypothesis (F-4). `2026-12-12-verify.md` confirms `pnpm verify` (format, lint, typecheck, test, boundaries) but did not include `spec:validate`.
- **Exact `git add` invocations / no wildcard adds:** Read-only; inferred from commit granularity only.
- **`packages/view/**` truly untouched at runtime:** Verified via `git diff ... --stat -- packages/view/` (empty), not via a build.
- **The full truncated tail of `2026-12-12-verify.md`:** `spec:validate` recording was cut off; assumed present per task 4.2 but not confirmed.

---

### Refutation summary — what can break / violate AGENTS.md

| Claimed risk | Why it does not hold |
|---|---|
| Equip validation order wrong | `equip.ts:23-42` implements `unknown-item → invalid-slot → catalog-slot-mismatch → item-not-in-inventory`; all four ordering fixtures pass. |
| Displaced id not appended last | `equip.ts:48-49` appends displaced after remaining inventory; `equip-replace.json` case passes. |
| Unequip leaves slot key | `unequip.ts:34` `delete newEquipment[slot]`; `unequip.json` empty-equipment case passes. |
| Unequip consults catalog / rejects unknown id | `unequip.ts` never imports `getItem`; `item-unknown` returns to inventory. |
| Prototype pollution via `delete` | `slot` validated to `['weapon','armor','accessory']` at `unequip.ts:22-24` before `delete`; `__proto__`/`constructor` unreachable. |
| Catalog mutation | `ITEM_CATALOG` + entries + bonuses all `Object.freeze`ed (`catalog.ts:21-46`). |
| Input mutation | Spread copies + `filter`; purity fixtures assert references unchanged. |
| Base stats / HP-MP changed by equip-unequip | `...character` spread preserves all non-equipment/inventory fields. |
| Non-determinism | Integer math only; `Math.min` clamp deterministic; no `Math.random`/`Date`. |
| Boundary leak (DOM/Node builtins in kernel) | Zero matches; `check:boundaries` exit 0; `packages/view/` untouched. |
| Wildcard git adds / unrelated bundling | Commit granularity scoped per commit subject; all carry `Refs: SUF-7`. |
| Tests not first | Failing suites (`65b2d8d`) precede implementation (`188250a`); red run recorded. |
| Fixtures not before code | `cdb91d8` (fixtures) precedes source commits. |
| Non-English artifacts | All English. |

---

### Residual risk (F-4)

If `pnpm spec:validate` does not actually report `7 passed, 0 failed`, task 4.2 is not complete and the `[x]` checkmark at `tasks.md:64` is inaccurate — the orchestrator must run `pnpm spec:validate`, record output in `2026-12-12-verify.md`, and correct the checkmark if needed. This does not block archiving of the code itself but keeps an OpenSpec artifact out of sync.

---

**Findings remain blocking: None.** F-1 resolved; F-2/F-3 accepted as verified safe; F-4 is an unverifiable hypothesis, not a blocker. The change is safe to archive once F-4 is confirmed.

**Report file path:** `openspec/changes/2026-12-12-suf-7-equip-unequip-items/reports/2026-12-12-adversarial-review.md`
