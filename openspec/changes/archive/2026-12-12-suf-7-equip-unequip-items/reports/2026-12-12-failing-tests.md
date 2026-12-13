# Failing Tests Report (Step 2)

**Change:** `2026-12-12-suf-7-equip-unequip-items`  
**Date:** 2026-12-12  
**Author:** spec-driven-dev orchestrator (executed by `kernel-developer`)

## 1. Context & Verification Command

In accordance with `docs/openspec-tasks-mandatory-steps.md` (Step 2) and `tasks.md` (tasks 2.1 through 2.5), four test suites were introduced to drive the implementation slices directly from the Step 1 fixtures.

### Test Command: `pnpm test`
- **Exit Code:** 1
- **Command Output:**
```
$ vitest run

 RUN  v5.1.2 /home/ivcam/.local/share/opencode/worktree/3bb7c2/feature/SUF-7-equip-unequip-items

 ❯ packages/kernel/test/effective-stats.test.ts (0 test)
 ❯ packages/kernel/test/equipment-contract.test.ts (0 test)
 ❯ packages/kernel/test/equipment.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 3 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  packages/kernel/test/effective-stats.test.ts [ packages/kernel/test/effective-stats.test.ts ]
Error: Cannot find module '../src/equipment/effective-stats' imported from /home/ivcam/.local/share/opencode/worktree/3bb7c2/feature/SUF-7-equip-unequip-items/packages/kernel/test/effective-stats.test.ts

 FAIL  packages/kernel/test/equipment-contract.test.ts [ packages/kernel/test/equipment-contract.test.ts ]
Error: Cannot find module '../src/equipment/equip' imported from /home/ivcam/.local/share/opencode/worktree/3bb7c2/feature/SUF-7-equip-unequip-items/packages/kernel/test/equipment-contract.test.ts

 FAIL  packages/kernel/test/equipment.test.ts [ packages/kernel/test/equipment.test.ts ]
Error: Cannot find module '../src/items/catalog' imported from /home/ivcam/.local/share/opencode/worktree/3bb7c2/feature/SUF-7-equip-unequip-items/packages/kernel/test/equipment.test.ts

 Test Files  3 failed | 17 passed (20)
      Tests  241 passed (241)
```

### Typecheck Command: `pnpm typecheck`
- **Exit Code:** 2
- **Command Output:**
```
$ tsc -b --pretty false && tsc -p packages/kernel/tsconfig.test.json --pretty false && tsc -p packages/view/tsconfig.test.json --pretty false && tsc -p tsconfig.tests.json --pretty false
packages/kernel/test/character-shape.test.ts(2,41): error TS2305: Module '"../src/index"' has no exported member 'EquipmentSlot'.
packages/kernel/test/character-shape.test.ts(2,56): error TS2305: Module '"../src/index"' has no exported member 'ItemId'.
packages/kernel/test/character-shape.test.ts(27,7): error TS2353: Object literal may only specify known properties, and 'inventory' does not exist in type 'Character'.
packages/kernel/test/character-shape.test.ts(48,7): error TS2578: Unused '@ts-expect-error' directive.
packages/kernel/test/character-shape.test.ts(52,7): error TS2353: Object literal may only specify known properties, and 'inventory' does not exist in type 'Character'.
packages/kernel/test/character-shape.test.ts(74,9): error TS2578: Unused '@ts-expect-error' directive.
packages/kernel/test/character-shape.test.ts(77,7): error TS2353: Object literal may only specify known properties, and 'inventory' does not exist in type 'Character'.
packages/kernel/test/character-shape.test.ts(99,7): error TS2353: Object literal may only specify known properties, and 'inventory' does not exist in type 'Character'.
packages/kernel/test/effective-stats.test.ts(3,35): error TS2307: Cannot find module '../src/equipment/effective-stats' or its corresponding type declarations.
packages/kernel/test/equipment-contract.test.ts(3,27): error TS2307: Cannot find module '../src/equipment/equip' or its corresponding type declarations.
packages/kernel/test/equipment-contract.test.ts(4,29): error TS2307: Cannot find module '../src/equipment/unequip' or its corresponding type declarations.
packages/kernel/test/equipment-contract.test.ts(5,38): error TS2307: Cannot find module '../src/equipment/types' or its corresponding type declarations.
packages/kernel/test/equipment.test.ts(3,38): error TS2307: Cannot find module '../src/items/catalog' or its corresponding type declarations.
packages/kernel/test/equipment.test.ts(4,39): error TS2307: Cannot find module '../src/items/types' or its corresponding type declarations.
packages/kernel/test/equipment.test.ts(5,27): error TS2307: Cannot find module '../src/equipment/equip' or its corresponding type declarations.
packages/kernel/test/equipment.test.ts(6,29): error TS2307: Cannot find module '../src/equipment/unequip' or its corresponding type declarations.
packages/kernel/test/equipment.test.ts(7,54): error TS2307: Cannot find module '../src/equipment/types' or its corresponding type declarations.
```

## 2. Failure Accounting by File

1. `packages/kernel/test/equipment.test.ts`: Missing modules `../src/items/catalog`, `../src/items/types`, `../src/equipment/equip`, `../src/equipment/unequip`, and `../src/equipment/types`.
2. `packages/kernel/test/effective-stats.test.ts`: Missing module `../src/equipment/effective-stats`.
3. `packages/kernel/test/equipment-contract.test.ts`: Missing modules `../src/equipment/equip`, `../src/equipment/unequip`, and `../src/equipment/types`.
4. `packages/kernel/test/character-shape.test.ts`: Missing exports `EquipmentSlot` and `ItemId` from `../src/index`; missing field `inventory` on type `Character`; unused `@ts-expect-error` directives due to `equipment` being un-narrowed (`Record<string, unknown>`).

All failures are exclusively due to missing implementation modules, types, and shape fields. No test expectation defects or syntax errors exist.
