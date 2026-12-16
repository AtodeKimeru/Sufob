$ pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm check:boundaries
$ prettier --check .
Checking formatting...
All matched files use Prettier code style!
$ eslint .
$ tsc -b --pretty false && tsc -p packages/kernel/tsconfig.test.json --pretty false && tsc -p packages/view/tsconfig.test.json --pretty false && tsc -p tsconfig.tests.json --pretty false
$ vitest run

 RUN  v5.1.2 /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map


 Test Files  33 passed (33)
      Tests  465 passed (465)
   Start at  01:15:41
   Duration  3.69s (transform 37%, import 36%, tests 18%, worker 9%)

    Isolate  33 workers spawned · ~659ms startup each (spawn + environment, per file)
             at least ~1.32s faster with isolate: false — reuses workers across files instead of one per file

$ node scripts/check-boundaries.mjs
DOM probe OK: document is not found (kernel isolation holds).
Lint probe OK: Math.random() triggers no-restricted-syntax (kernel boundary holds).
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/cast-spell.json: openspec/specs/kernel-contract/spec.md#spell-casting-castspell resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/cast-spell.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/combatant-shape.json: openspec/specs/kernel-contract/spec.md#combat-state-and-combatant-shape resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/combatant-shape.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/damage.json: openspec/specs/kernel-contract/spec.md#damage-on-spell-cast-castspell-targeting resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/damage.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/end-turn.json: openspec/specs/kernel-contract/spec.md#turn-advance-endturn resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/end-turn.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/enemy-ai-events.json: openspec/specs/kernel-contract/spec.md#enemy-ai-action-events resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/enemy-ai-events.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/enemy-ai.json: openspec/specs/kernel-contract/spec.md#deterministic-enemy-ai-turn-runenemyturn resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/enemy-ai.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/get-active-combatant.json: openspec/specs/kernel-contract/spec.md#active-combatant-getactivecombatant resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/get-active-combatant.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/start-combat.json: openspec/specs/kernel-contract/spec.md#combat-initialization-startcombat resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/start-combat.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/supercover-corner.json: openspec/specs/grid/spec.md#supercover-line-of-sight resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/grid/spec.md)
Fixture probe OK: fixtures/combat/supercover-corner.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/turn-cycle-determinism.json: openspec/specs/kernel-contract/spec.md#turn-cycle-determinism-and-immutability resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/turn-cycle-determinism.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/turn-order.json: openspec/specs/kernel-contract/spec.md#deterministic-turn-order resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/turn-order.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/combat/victory.json: openspec/specs/kernel-contract/spec.md#combat-outcome-evaluation-evaluatecombat resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/combat/victory.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/board-creation.json: openspec/specs/kernel-contract/spec.md#board-creation-createcombatboard resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/grid/board-creation.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/board.json: openspec/specs/grid/spec.md#cell-and-gridbounds-types resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/grid/spec.md)
Fixture probe OK: fixtures/grid/board.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/occupancy.json: openspec/specs/kernel-contract/spec.md#occupancy-queries-and-determinism-combatantat-combatantsonboard resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/grid/occupancy.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/placement.json: openspec/specs/kernel-contract/spec.md#validated-placement-placecombatant resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/grid/placement.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/registry.json: openspec/specs/grid/spec.md#map-content-registry-createmapregistry resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/grid/spec.md)
Fixture probe OK: fixtures/grid/registry.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/grid/tiled-contract.json: openspec/specs/grid/spec.md#tiled-json-map-rules-parsing-parsetiledmap resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/grid/spec.md)
Fixture probe OK: fixtures/grid/tiled-contract.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/kernel/character-creation.json: openspec/specs/character-creation/spec.md#character-creation-succeeds-for-a-valid-name resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/character-creation/spec.md)
Fixture probe OK: fixtures/kernel/character-creation.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/kernel/equipment-purity.json: openspec/specs/kernel-contract/spec.md#equip-and-unequip-purity resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/kernel/equipment-purity.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/kernel/equipment-result.json: openspec/specs/kernel-contract/spec.md#equip-and-unequip-result-envelope resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/kernel/equipment-result.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/kernel/integer-floor-division.json: openspec/specs/kernel-contract/spec.md#integer-floor-division resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/kernel-contract/spec.md)
Fixture probe OK: fixtures/kernel/integer-floor-division.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/effective-stats-clamp.json: openspec/specs/progression/spec.md#effective-current-hp-and-mp-are-clamped-to-the-effective-maximum resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/effective-stats-clamp.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/effective-stats.json: openspec/specs/progression/spec.md#effective-stats-add-equipped-bonuses-to-base-stats resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/effective-stats.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/equip-rejections.json: openspec/specs/progression/spec.md#equip-and-unequip-rejections-return-stable-error-codes resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/equip-rejections.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/equip-replace.json: openspec/specs/progression/spec.md#equipping-into-an-occupied-slot-replaces-the-equipped-item resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/equip-replace.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/equip.json: openspec/specs/progression/spec.md#equipping-an-item-fills-an-empty-slot resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/equip.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/immutable-fields.json: openspec/specs/progression/spec.md#unchanged-character-fields resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/immutable-fields.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/invalid-xp.json: openspec/specs/progression/spec.md#invalid-xp-amounts-are-rejected resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/invalid-xp.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/item-catalog.json: openspec/specs/progression/spec.md#static-immutable-item-catalog resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/item-catalog.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/known-spells.json: openspec/specs/progression/spec.md#known-spells-are-queried-in-catalog-order resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/known-spells.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/level-cap.json: openspec/specs/progression/spec.md#level-cap-at-10-stops-progression resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/level-cap.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/spell-catalog.json: openspec/specs/progression/spec.md#static-immutable-spell-catalog resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/spell-catalog.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/spell-unlocks.json: openspec/specs/progression/spec.md#level-up-unlocks-spells-from-the-catalog resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/spell-unlocks.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/starting-spell.json: openspec/specs/progression/spec.md#starting-spell-is-seeded-at-character-creation resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/starting-spell.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/unequip.json: openspec/specs/progression/spec.md#unequipping-an-item-empties-its-slot resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/unequip.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/progression/xp-threshold.json: openspec/specs/progression/spec.md#character-gains-xp-and-crosses-a-level-threshold resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/progression/spec.md)
Fixture probe OK: fixtures/progression/xp-threshold.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/world/mob-group-parsing.json: openspec/specs/world-and-encounters/spec.md#overworld-map-class-contract resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/world-and-encounters/spec.md)
Fixture probe OK: fixtures/world/mob-group-parsing.json.
  (fixture /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/fixtures/world/monster-templates.json: openspec/specs/monster-templates/spec.md#monster-template-catalog-defines-base-stats-and-spells resolves to /home/ivcam/codezone/sufob/.worktrees/feature/SUF-10-see-monster-groups-map/openspec/specs/monster-templates/spec.md)
Fixture probe OK: fixtures/world/monster-templates.json.
