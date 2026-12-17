import { expect } from 'vitest';
import type { Character, CharacterName } from '../src/character/character';
import type { MapClass, MapRules } from '../src/map/types';
import type { Cell } from '../src/grid/cell';
import { combatantsOnBoard } from '../src/grid/board';

import * as Combat from '../src/combat';
import type { CombatEvent, CombatOutcome, Combatant, EnemyTurnResult } from '../src/combat';

export type FixtureMap = {
  width: number;
  height: number;
  blocked: number[];
  collision?: number[];
  mapId?: string;
  mapClass?: string;
};

export type FixturePreludeOp =
  | { op: 'endTurn' }
  | { op: 'castSpell'; spellId: string; targetId?: string }
  | {
      op: 'override';
      id: string;
      currentAp?: number;
      currentMp?: number;
      currentHp?: number;
      activeIndex?: number;
      turnOrder?: string[];
      spells?: string[];
    };

export type FixtureAction =
  | { op: 'start' }
  | { op: 'endTurn' }
  | { op: 'getActive' }
  | { op: 'castSpell'; spellId: string; targetId?: string }
  | { op: 'evaluate' }
  | { op: 'enemyTurn' }
  | { op: 'move'; path: Cell[]; combatantId?: string }
  | { op: 'endCombat'; outcome: 'player-win' | 'player-loss' | 'ongoing'; xp: number };

export type CombatantProjection = {
  id: string;
  currentAp: number;
  currentMp: number;
  currentHp: number;
  characterCurrentMp: number;
};

export type StateProjection = {
  ok: boolean;
  error?: string;
  activeId?: string;
  activeAp?: number;
  activeMp?: number;
  activeIndex?: number;
  round?: number;
  turnOrder?: string[];
  combatants?: CombatantProjection[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  board?: any[];
  boardOccupants?: Array<{ id: string; cell: Cell }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  result?: any;
} & ({ ok: true; activeId: string } | { ok: false });

export type EvaluationProjection =
  { ok: true; outcome: CombatOutcome } | { ok: false; error: string };

export type EnemyTurnProjection =
  | {
      ok: true;
      activeId: string;
      round: number;
      activeAp: number | undefined;
      combatants: CombatantProjection[];
      events: readonly CombatEvent[];
    }
  | { ok: false; error: string };

export function buildCharacter(
  id: string,
  currentHp: number,
  currentMp: number,
  spells: readonly string[] = [],
  overrides: Partial<Character> = {}
): Character {
  return {
    id,
    name: `Name-${id}` as CharacterName,
    level: 1,
    experience: 0,
    attack: 10,
    defense: 5,
    speed: 5,
    vitality: 10,
    maxHp: 100,
    currentHp,
    maxMp: 3,
    currentMp,
    availableStatPoints: 0,
    spells,
    equipment: {},
    inventory: [],
    // SUF-10 defaults
    templateId: undefined,
    team: 'A',
    isPlayer: true,
    currentAp: 6,
    currentWp: 4,
    spellXp: {},
    position: { x: 0, y: 0 },
    ...overrides,
  };
}

export function buildMapRules(spec: FixtureMap): MapRules {
  const length = spec.width * spec.height;
  let collision: Uint8Array;
  if (spec.collision !== undefined) {
    // Fixture provides a full collision array; use its values/length as-is so
    // collision-length-mismatch is exercised faithfully by createCombatBoard.
    collision = new Uint8Array(spec.collision.length);
    for (let i = 0; i < spec.collision.length; i++) {
      collision[i] = spec.collision[i] ?? 0;
    }
  } else {
    collision = new Uint8Array(length);
    for (const index of spec.blocked) {
      if (index >= 0 && index < length) collision[index] = 1;
    }
  }
  return {
    mapId: spec.mapId ?? 'fixture-map',
    mapClass: (spec.mapClass ?? 'combat') as MapClass,
    width: spec.width,
    height: spec.height,
    collision,
    blocksLoS: new Uint8Array(length),
    exits: [],
    teamASpawns: [],
    teamBSpawns: [],
    mobGroupAnchors: [],
  };
}

function isCombatState(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any
): state is {
  playerId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  combatants: readonly any[];
  turnOrder: readonly string[];
  activeIndex: number;
  round: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  board: any;
} {
  return (
    state &&
    typeof state === 'object' &&
    'playerId' in state &&
    'combatants' in state &&
    'turnOrder' in state &&
    'activeIndex' in state &&
    'round' in state &&
    'board' in state
  );
}

export function projectState(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  result: any
): StateProjection {
  if (!result.ok) {
    return { ok: false, error: result.error };
  }
  const state = result.value;

  if (isCombatState(state)) {
    const activeId = state.turnOrder[state.activeIndex];
    if (!activeId) {
      return { ok: false, error: 'Invalid active index' };
    }
    const activeCombatant = state.combatants.find((c) => c.id === activeId);

    const combatantsProjection = state.combatants.map((c) => ({
      id: c.id,
      currentAp: c.currentAp,
      currentMp: c.currentMp,
      currentHp: c.character.currentHp,
      characterCurrentMp: c.character.currentMp,
    }));

    const turnOrder = [...state.turnOrder];

    return {
      ok: true,
      activeId,
      activeAp: activeCombatant?.currentAp,
      activeMp: activeCombatant?.currentMp,
      activeIndex: state.activeIndex,
      round: state.round,
      turnOrder,
      combatants: combatantsProjection,
      board: combatantsOnBoard(state.board),
      boardOccupants: combatantsOnBoard(state.board),
      result: {
        turnOrder,
        combatants: combatantsProjection,
        boardOccupants: combatantsOnBoard(state.board),
        activeId,
        activeIndex: state.activeIndex,
        activeAp: state.combatants[state.activeIndex]?.currentAp,
        activeMp: state.combatants[state.activeIndex]?.currentMp,
        round: state.round,
      },
    };
  } else if (state.id && state.character) {
    // Direct combatant (getActiveCombatant case)
    return { ok: true, activeId: state.id };
  } else {
    // Fallback
    const activeId = state.turnOrder?.[state.activeIndex];
    if (!activeId) {
      return { ok: false, error: 'No active combatant' };
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const activeCombatant = state.combatants?.find((c: any) => c.id === activeId);
    return {
      ok: true,
      activeId,
      activeAp: activeCombatant?.currentAp,
      activeMp: activeCombatant?.currentMp,
      activeIndex: state.activeIndex,
      round: state.round,
      turnOrder: [...state.turnOrder],
      combatants:
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        state.combatants?.map((c: any) => ({
          id: c.id,
          currentAp: c.currentAp,
          currentMp: c.currentMp,
          currentHp: c.character.currentHp,
          characterCurrentMp: c.character.currentMp,
        })) ?? [],
      board: combatantsOnBoard(state.board),
      boardOccupants: combatantsOnBoard(state.board),
      result: {
        turnOrder: [...state.turnOrder],
        combatants:
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          state.combatants?.map((c: any) => ({
            id: c.id,
            characterCurrentMp: c.character.currentMp,
            currentAp: c.currentAp,
            currentMp: c.currentMp,
            currentHp: c.character.currentHp,
          })) ?? [],
        boardOccupants: combatantsOnBoard(state.board),
        activeId,
        activeIndex: state.activeIndex,
        activeAp: activeCombatant?.currentAp,
        activeMp: activeCombatant?.currentMp,
        round: state.round,
      },
    };
  }
}

function projectCombatants(combatants: readonly Combatant[]): CombatantProjection[] {
  return combatants.map((c) => ({
    id: c.id,
    currentAp: c.currentAp,
    currentMp: c.currentMp,
    currentHp: c.character.currentHp,
    characterCurrentMp: c.character.currentMp,
  }));
}

export function projectEnemyTurn(result: EnemyTurnResult): EnemyTurnProjection {
  if (!result.ok) {
    return { ok: false, error: result.error };
  }
  const state = result.value.state;
  const activeId = state.turnOrder[state.activeIndex] ?? '';
  const activeCombatant = state.combatants.find((c) => c.id === activeId);
  return {
    ok: true,
    activeId,
    round: state.round,
    activeAp: activeCombatant?.currentAp,
    combatants: projectCombatants(state.combatants),
    events: result.value.events,
  };
}

export function applyPrelude(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any,
  prelude: FixturePreludeOp[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  let current = state;
  for (const op of prelude) {
    if (op.op === 'endTurn') {
      const result = Combat.endTurn(current);
      if (!result.ok) return result;
      current = result.value;
    } else if (op.op === 'castSpell') {
      const result = Combat.castSpell(current, op.spellId, op.targetId);
      if (!result.ok) return result;
      current = result.value;
    } else if (op.op === 'override') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyOp = op as any;
      current = {
        ...current,
        ...(anyOp.activeIndex !== undefined ? { activeIndex: anyOp.activeIndex } : {}),
        ...(anyOp.turnOrder !== undefined ? { turnOrder: anyOp.turnOrder } : {}),
        combatants: anyOp.id
          ? current.combatants.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (c: any) => {
                if (c.id !== anyOp.id) return c;
                return {
                  ...c,
                  currentAp: anyOp.currentAp ?? c.currentAp,
                  currentMp: anyOp.currentMp ?? c.currentMp,
                  character: {
                    ...c.character,
                    currentHp: anyOp.currentHp ?? c.character.currentHp,
                    spells: anyOp.spells ?? c.character.spells,
                  },
                };
              }
            )
          : current.combatants,
      };
    }
  }
  return current;
}

export function runCastSpell(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any,
  spellId: string,
  targetId?: string
): ReturnType<typeof Combat.castSpell> {
  return Combat.castSpell(state, spellId, targetId);
}

export function runAction(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any,
  action: FixtureAction,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  switch (action.op) {
    case 'start':
      return Combat.startCombat({
        mapRules: buildMapRules(input.map),
        player: {
          character: buildCharacter(
            input.player.id,
            input.player.currentHp,
            input.player.currentMp,
            input.spells ?? input.player.spells ?? []
          ),
          cell: input.player.cell,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        enemies: input.enemies.map((e: any) => ({
          character: buildCharacter(e.id, e.currentHp, e.currentMp, input.spells ?? e.spells ?? []),
          cell: e.cell,
        })),
      });
    case 'endTurn':
      return Combat.endTurn(state);
    case 'getActive':
      return Combat.getActiveCombatant(state);
    case 'castSpell':
      return Combat.castSpell(state, action.spellId, action.targetId);
    case 'evaluate':
      return { ok: true, outcome: Combat.evaluateCombat(state) };
    case 'enemyTurn':
      return Combat.runEnemyTurn(state);
    case 'move':
      return Combat.spendMpToMoveInCombat(state, action.path, action.combatantId);
    case 'endCombat':
      return Combat.endCombat({ state, outcome: action.outcome, xp: action.xp });
    default:
      throw new Error('Unknown action op');
  }
}

export function checkProjection(
  projection: StateProjection,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  expected: any
) {
  // Use toMatchObject to only check properties that are present in expected
  expect(projection).toMatchObject(expected);
}
