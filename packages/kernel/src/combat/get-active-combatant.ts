/**
 * Active combatant: getActiveCombatant.
 *
 * Returns the combatant currently taking their turn.
 *
 * @throws {invalid-combat-state} if activeIndex is out of bounds
 * @throws {invalid-combat-state} if turnOrder contains ids not in combatants array
 */
export function getActiveCombatant(state: CombatState): GetActiveCombatantResult {
  // Validate activeIndex
  if (
    state.activeIndex < 0 ||
    state.activeIndex >= state.turnOrder.length
  ) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  
  // Validate that all turnOrder entries have corresponding combatants
  const activeId = state.turnOrder[state.activeIndex];
  const combatantMap = new Map(state.combatants.map((c) => [c.id, c]));
  
  for (const id of state.turnOrder) {
    if (!combatantMap.has(id)) {
      return { ok: false, error: 'invalid-combat-state' };
    }
  }
  
  // Find the combatant with this id
  const combatant = state.combatants.find((c) => c.id === activeId);
  
  if (!combatant) {
    return { ok: false, error: 'invalid-combat-state' };
  }
  
  return { ok: true, value: combatant };
}
