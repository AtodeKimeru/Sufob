/**
 * Engage Monster - Overworld to Combat transition.
 *
 * Orchestrates:
 * 1. Find the target monster group
 * 2. Select a combat map (prefix match → fallback)
 * 3. Select spawn cells for player (team A) and enemies (team B)
 * 4. Call startCombat to create the CombatState
 */

import type { Character } from '../character/character';
import type { StartCombatInput, StartCombatResult } from '../combat/types';
import { startCombat } from '../combat';
import type { Cell } from '../grid/cell';
import { selectCombatMap } from './map-selection';
import { selectPlayerSpawn, selectEnemySpawns } from './spawn-selection';
import type {
  OverworldState,
  EngageMonster,
  MapRegistry,
  EngageMonsterResult,
  MonsterGroup,
} from './types';

/**
 * Converts a MonsterGroup's enemies into Combatant format for startCombat.
 */
function monsterGroupToCombatants(group: MonsterGroup): Array<{
  character: Character;
  cell: Cell;
}> {
  return group.enemies.map((enemy) => ({
    character: enemy,
    cell: group.cell, // All enemies in a group share the same overworld cell initially
  }));
}

/**
 * Engages a monster group from the overworld state, transitioning to combat.
 *
 * @param state - Current overworld state
 * @param command - EngageMonster command with target monsterGroupId
 * @param registry - Map registry for combat map selection
 * @returns CombatState on success, or tagged error
 */
export function engageMonster(
  state: OverworldState,
  command: EngageMonster,
  registry: MapRegistry
): EngageMonsterResult {
  // Step 1: Find the target monster group
  const monsterGroup = state.monsterGroups.find((g) => g.id === command.monsterGroupId);
  if (!monsterGroup) {
    return { ok: false, error: 'monster-group-not-found' };
  }

  // Step 2: Select combat map
  const combatMap = selectCombatMap(state.currentMapId, registry);
  if (!combatMap) {
    return { ok: false, error: 'no-combat-map' };
  }

  // Validate combat map has required spawn points
  if (combatMap.teamASpawns.length === 0 || combatMap.teamBSpawns.length === 0) {
    return { ok: false, error: 'invalid-combat-map' };
  }

  // Step 3: Select spawn cells
  const occupied = new Set<number>();
  const width = combatMap.width;

  // Player spawn (team A) - first free cell that is not collision-blocked
  const playerSpawn = selectPlayerSpawn(
    combatMap.teamASpawns,
    occupied,
    width,
    combatMap.collision
  );
  if (!playerSpawn) {
    return { ok: false, error: 'invalid-combat-map' };
  }
  occupied.add(playerSpawn.y * width + playerSpawn.x);

  // Enemy spawns (team B) - sorted by enemy id
  const enemiesForCombat = monsterGroupToCombatants(monsterGroup);
  // Sort enemies by id for deterministic assignment (UTF-16 code unit ordering)
  const sortedEnemies = [...enemiesForCombat].sort((a, b) =>
    a.character.id < b.character.id ? -1 : a.character.id > b.character.id ? 1 : 0
  );

  // Create combatant objects for spawn selection
  const enemyCombatants = sortedEnemies.map((e) => ({
    id: e.character.id,
    character: e.character,
    currentAp: 0,
    currentMp: 0,
  }));

  const enemySpawns = selectEnemySpawns(
    enemyCombatants,
    combatMap.teamBSpawns,
    occupied,
    width,
    combatMap.collision
  );

  if (!enemySpawns) {
    return { ok: false, error: 'invalid-combat-map' };
  }

  // Step 4: Build StartCombatInput and call startCombat
  // We know enemySpawns corresponds 1:1 with sortedEnemies by construction,
  // so the find should always succeed.
  const enemiesInput = enemySpawns.map((es) => {
    const enemyData = sortedEnemies.find((e) => e.character.id === es.enemyId);
    // This is a correctness guarantee from our spawn selection logic
    if (!enemyData) {
      return { ok: false, error: 'invalid-combat-map' as const };
    }
    return {
      character: enemyData.character,
      cell: es.cell,
    };
  });

  // Verify all enemies were found (type narrowing)
  if (enemiesInput.some((e) => 'error' in e)) {
    return { ok: false, error: 'invalid-combat-map' };
  }

  const startInput: StartCombatInput = {
    mapRules: combatMap,
    player: {
      character: state.player,
      cell: playerSpawn,
    },
    enemies: enemiesInput as Array<{ character: Character; cell: Cell }>,
  };

  const result: StartCombatResult = startCombat(startInput);

  if (!result.ok) {
    // Map startCombat errors to engageMonster errors
    // Note: startCombat should not fail here if our spawn selection is correct
    return { ok: false, error: 'invalid-combat-map' };
  }

  // The combat state already has the correct playerId from startCombat
  return { ok: true, value: result.value };
}
