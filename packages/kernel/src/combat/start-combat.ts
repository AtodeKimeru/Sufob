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

import type { Character } from '../character/character';
import { combatantsOnBoard, createCombatBoard, placeCombatant } from '../grid/board';
import type { CombatBoard } from '../grid/board';
import type { Cell } from '../grid/cell';
import { buildTurnOrder } from './turn-order';
import type {
  Combatant,
  CombatantPlacement,
  CombatState,
  StartCombatError,
  StartCombatInput,
  StartCombatResult,
} from './types';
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

  // Step 1: Check player empty id
  if (player.character.id === '') {
    return { ok: false, error: 'invalid-combatant-id' };
  }

  // Step 2: Check player defeated
  if (player.character.currentHp <= 0) {
    return { ok: false, error: 'player-defeated' };
  }

  // Step 3: Check no-enemies
  if (enemies.length === 0) {
    return { ok: false, error: 'no-enemies' };
  }

  // Step 4: Check enemy empty ids
  if (enemies.some((e) => e.character.id === '')) {
    return { ok: false, error: 'invalid-combatant-id' };
  }

  // Step 5: Check duplicate ids
  const allIds = [player.character.id, ...enemies.map((e) => e.character.id)];
  const idSet = new Set(allIds);
  if (idSet.size !== allIds.length) {
    return { ok: false, error: 'duplicate-combatant-id' };
  }

  // Step 6: Create the board
  const boardResult = createCombatBoard(mapRules);
  if (!boardResult.ok) {
    return { ok: false, error: boardResult.error };
  }
  const board = boardResult.value;

  // Step 7: Place the player
  const playerPlacement = placeCombatant(board, player.character.id, player.cell);
  if (!playerPlacement.ok) {
    return { ok: false, error: playerPlacement.error };
  }
  const boardAfterPlayer = playerPlacement.value;

  // Step 8: Sort enemies by id for placement
  const enemiesSorted = [...enemies].sort((a, b) =>
    a.character.id < b.character.id ? -1 : a.character.id > b.character.id ? 1 : 0
  );

  // Step 8 continued: Place each enemy
  let currentBoard = boardAfterPlayer;
  for (const enemy of enemiesSorted) {
    const enemyResult = placeCombatant(currentBoard, enemy.character.id, enemy.cell);
    if (!enemyResult.ok) {
      return { ok: false, error: enemyResult.error };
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
  const playerCombatant: Combatant = {
    id: player.character.id,
    character: player.character,
    currentAp: BASE_AP,
    currentMp: BASE_MP,
  };

  // Build enemy combatants in turn order (skipping player id which is first)
  const enemyCombatants: Combatant[] = enemiesSorted.map((e) => ({
    id: e.character.id,
    character: e.character,
    currentAp: 0,
    currentMp: 0,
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
