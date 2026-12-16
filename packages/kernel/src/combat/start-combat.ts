/**
 * Combat initialization: startCombat.
 *
 * Creates a CombatState from combat placements. Validation order:
 * 1. no-enemies
 * 2. invalid-combatant-id (empty id)
 * 3. duplicate-combatant-id
 * 4. player-defeated
 * 5. createCombatBoard errors
 * 6. player placement errors
 * 7. enemy placement errors (in ascending id order)
 */

import { createCombatBoard, placeCombatant } from '../grid/board';
import type { PlacementError } from '../grid/board';
import { buildTurnOrder } from './turn-order';
import type { Combatant, CombatState, StartCombatInput, StartCombatResult } from './types';
import { BASE_AP, BASE_MP } from './types';

/**
 * Creates a combat state from the input.
 *
 * Steps:
 * 1. Build the board from mapRules
 * 2. Place the player on their cell
 * 3. Place enemies in ascending id order
 * 4. Build turn order (player first, then sorted enemies)
 * 5. Build combatant array (player first, then enemies in turn order)
 * 6. Return CombatState with round 1, activeIndex 0, player at 6/0, enemies at 0/0
 */
export function startCombat(input: StartCombatInput): StartCombatResult {
  const { mapRules, player, enemies } = input;

  // Step 1: Check no-enemies
  if (enemies.length === 0) {
    return { ok: false, error: 'no-enemies' };
  }

  // Step 2: Check invalid-combatant-id (empty player id OR any enemy id empty)
  if (player.character.id === '') {
    return { ok: false, error: 'invalid-combatant-id' };
  }
  if (enemies.some((e) => e.character.id === '')) {
    return { ok: false, error: 'invalid-combatant-id' };
  }

  // Step 3: Check duplicate-combatant-id
  const allIds = [player.character.id, ...enemies.map((e) => e.character.id)];
  const idSet = new Set(allIds);
  if (idSet.size !== allIds.length) {
    return { ok: false, error: 'duplicate-combatant-id' };
  }

  // Step 4: Check player-defeated
  if (player.character.currentHp <= 0) {
    return { ok: false, error: 'player-defeated' };
  }

  // Step 5: Create the board
  const boardResult = createCombatBoard(mapRules);
  if (!boardResult.ok) {
    return { ok: false, error: boardResult.error };
  }
  const board = boardResult.value;

  // Step 6: Place the player
  const playerPlacement = placeCombatant(board, player.character.id, player.cell);
  if (!playerPlacement.ok) {
    // combatant-not-at-origin is only from moveCombatant, never from placeCombatant
    const error = playerPlacement.error as Exclude<
      PlacementError,
      'unknown-board' | 'combatant-not-at-origin'
    >;
    return { ok: false, error };
  }
  const boardAfterPlayer = playerPlacement.value;

  // Step 7: Sort enemies by id for placement
  const enemiesSorted = [...enemies].sort((a, b) =>
    a.character.id < b.character.id ? -1 : a.character.id > b.character.id ? 1 : 0
  );

  // Step 7 continued: Place each enemy
  let currentBoard = boardAfterPlayer;
  for (const enemy of enemiesSorted) {
    const enemyResult = placeCombatant(currentBoard, enemy.character.id, enemy.cell);
    if (!enemyResult.ok) {
      // combatant-not-at-origin is only from moveCombatant, never from placeCombatant
      const error = enemyResult.error as Exclude<
        PlacementError,
        'unknown-board' | 'combatant-not-at-origin'
      >;
      return { ok: false, error };
    }
    currentBoard = enemyResult.value;
  }

  // Build the final board
  const finalBoard = currentBoard;

  // Build turn order: player first, then enemies sorted by code-unit order
  const enemyIds = enemies.map((e) => e.character.id);
  const turnOrder = buildTurnOrder(player.character.id, enemyIds);

  // Build combatants array (player first, then enemies in turn order)
  // Player is always first in the array
  // Per spec: currentMp sync from character sheet, then override player to BASE_MP (3)
  const playerCombatant: Combatant = {
    id: player.character.id,
    character: player.character,
    currentAp: BASE_AP,
    currentMp: BASE_MP, // overridden to 3 per spec: sync from character sheet then override
  };

  // Build enemy combatants in turn order (skipping player id which is first)
  // Enemies keep synced MP from character sheet (not overridden to 0)
  const enemyCombatants: Combatant[] = enemiesSorted.map((e) => ({
    id: e.character.id,
    character: e.character,
    currentAp: 0,
    currentMp: e.character.currentMp, // synced from character sheet
  }));

  // Create the combatants array in the same order as turnOrder
  const turnOrderToCombatant = new Map<string, Combatant>();
  turnOrderToCombatant.set(playerCombatant.id, playerCombatant);
  for (const ec of enemyCombatants) {
    turnOrderToCombatant.set(ec.id, ec);
  }
  const combatants = turnOrder.map((id) => turnOrderToCombatant.get(id)!) as readonly Combatant[];

  // Build the final state
  const state: CombatState = {
    playerId: player.character.id,
    combatants: Object.freeze(combatants),
    turnOrder: Object.freeze(turnOrder),
    activeIndex: 0,
    round: 1,
    board: finalBoard,
  };

  return { ok: true, value: Object.freeze(state) };
}
