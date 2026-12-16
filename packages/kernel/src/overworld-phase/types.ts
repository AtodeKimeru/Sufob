/**
 * Overworld Phase types for the simulation kernel.
 *
 * This module handles the transition from overworld exploration to combat
 * by engaging a monster group and creating a CombatState via startCombat.
 */

import type { Character } from '../character/character';
import type { Cell } from '../grid/cell';
import type { MapRules } from '../map/types';

/**
 * A monster group on the overworld map.
 */
export type MonsterGroup = {
  readonly id: string;
  readonly cell: Cell;
  readonly enemies: readonly Character[];
};

/**
 * The complete overworld state containing the player, current map,
 * and all monster groups present on that map.
 */
export type OverworldState = {
  readonly player: Character;
  readonly currentMapId: string;
  readonly monsterGroups: readonly MonsterGroup[];
  readonly respawnTimers: Readonly<Record<string, number>>;
};

/**
 * Command to engage a specific monster group from the overworld state.
 */
export type EngageMonster = {
  readonly type: 'engage-monster';
  readonly monsterGroupId: string;
};

/**
 * Registry of all available maps (both overworld and combat).
 * Used for deterministic combat map selection.
 */
export type MapRegistry = {
  readonly maps: readonly MapRules[];
};

/**
 * Error codes returned by engageMonster.
 */
export type EngageMonsterError = 'monster-group-not-found' | 'no-combat-map' | 'invalid-combat-map';

/**
 * Result of the engageMonster operation.
 */
export type EngageMonsterResult =
  | { readonly ok: true; readonly value: import('../combat/types').CombatState }
  | { readonly ok: false; readonly error: EngageMonsterError };
