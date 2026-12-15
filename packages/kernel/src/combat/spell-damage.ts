/**
 * Fixed per-spell damage for the MVP combat slice (design D1).
 *
 * The table lives in the combat package on purpose: the progression capability pins
 * `SpellCatalogEntry` to `{ id, name, apCost, unlockLevel }`, so damage stays a
 * combat-owned placeholder until the `combat-rules` change replaces it with real
 * spell definitions.
 *
 * Values are fixed integers; no attack/defense scaling, variance or healing.
 *
 * TODO(combat-rules): This table must be kept in sync with `packages/kernel/src/spells/catalog.ts`.
 * When the combat-rules change replaces this placeholder with spell definitions,
 * the table can be derived from the catalog. Until then, any catalog addition
 * requires a matching entry here, or the enemy AI will cast it for 0 damage.
 */
const SPELL_DAMAGE: Readonly<Record<string, number>> = Object.freeze({
  'spell-strike': 4,
  'spell-spark': 3,
  'spell-shove': 2,
  'spell-burst': 6,
  'spell-mend': 0,
});

/**
 * Returns the fixed damage `spellId` deals, or `0` for an id outside the table.
 *
 * The `0` default is defensive: `castSpell` resolves the catalog entry before
 * applying damage, so an unknown id can never reach this lookup in practice.
 */
export function getSpellDamage(spellId: string): number {
  return SPELL_DAMAGE[spellId] ?? 0;
}
