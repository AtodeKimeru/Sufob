/**
 * The single kernel transition of the view (design-view D7, kernel design D6).
 *
 * Given the current state, one typed command and the log so far, it applies the
 * command to the kernel, runs the enemy phase until control returns to the player
 * or the fight is decided, and returns the new state, the appended log entries and
 * the outcome.
 *
 * Pure: no mutation of the input, no I/O, no clock, no randomness, no throws for
 * any kernel result.
 */

import {
  castSpell,
  endTurn,
  evaluateCombat,
  getActiveCombatant,
  runEnemyTurn,
  spendMpToMoveInCombat,
} from '@sufob/kernel';
import type { CombatOutcome, CombatState, CombatEvent } from '@sufob/kernel';
import type { KernelCombatCommand } from '../input/commands';
import { appendEntry, describeTransition } from './log';
import type { LogEntry } from './log';

/** View-facing name for the kernel outcome; the view never re-derives it. */
export type GameOutcome = CombatOutcome;

export type LoopInput = {
  readonly state: CombatState;
  readonly log: readonly LogEntry[];
  readonly command: KernelCombatCommand;
};

export type LoopResult = {
  readonly state: CombatState;
  readonly log: readonly LogEntry[];
  readonly outcome: GameOutcome;
  readonly error: string | null;
};

type KernelStep =
  | { readonly ok: true; readonly state: CombatState }
  | { readonly ok: false; readonly error: string };

function applyKernelCommand(state: CombatState, command: KernelCombatCommand): KernelStep {
  if (command.kind === 'castSpell') {
    const result = castSpell(state, command.spellId, command.targetId);
    return result.ok ? { ok: true, state: result.value } : { ok: false, error: result.error };
  }
  if (command.kind === 'move') {
    const result = spendMpToMoveInCombat(state, command.path, state.playerId);
    return result.ok ? { ok: true, state: result.value } : { ok: false, error: result.error };
  }
  const result = endTurn(state);
  return result.ok ? { ok: true, state: result.value } : { ok: false, error: result.error };
}

function labelFor(state: CombatState, command: KernelCombatCommand): string {
  const active = getActiveCombatant(state);
  const name = active.ok ? active.value.character.name : 'Combatant';
  if (command.kind === 'castSpell') {
    return `${name} casts ${command.spellId}`;
  }
  if (command.kind === 'move') {
    return `${name} moves`;
  }
  return `${name} ends their turn`;
}

/** True if the enemy turn events indicate the turn was already ended (contains turn-end). */
function turnWasEnded(events: readonly CombatEvent[]): boolean {
  return events.some((e) => e.type === 'turn-end');
}

export function applyCommand(input: LoopInput): LoopResult {
  const before = input.state;
  let log = input.log;

  const priorOutcome = evaluateCombat(before);
  if (priorOutcome !== 'ongoing') {
    return { state: before, log, outcome: priorOutcome, error: null };
  }

  const commandResult = applyKernelCommand(before, input.command);
  if (!commandResult.ok) {
    log = appendEntry(
      log,
      'error',
      `${labelFor(before, input.command)} rejected: ${commandResult.error}`
    );
    return { state: before, log, outcome: priorOutcome, error: commandResult.error };
  }

  let state = commandResult.state;
  const commandLine = describeTransition(
    before,
    state,
    labelFor(before, input.command),
    input.command.kind === 'move' ? input.command.path : undefined
  );
  log = appendEntry(log, commandLine.kind, commandLine.text);

  // Enemy phase: bounded by a safe multiple of combatants.
  // Each enemy can take multiple actions (casts) before its turn ends.
  // With 6 AP and 2-AP spells, up to 3 casts + 1 endTurn = 4 steps per enemy.
  // A safe bound is 4 steps per combatant (covers all realistic AP/spell combinations).
  const limit = state.combatants.length * 4;
  let steps = 0;

  while (steps < limit && evaluateCombat(state) === 'ongoing') {
    const active = getActiveCombatant(state);
    if (!active.ok) {
      log = appendEntry(log, 'error', `Enemy phase aborted: ${active.error}`);
      break;
    }
    if (active.value.id === state.playerId) {
      break;
    }

    const enemyName = active.value.character.name;
    const beforeEnemyTurn = state;
    const enemyTurn = runEnemyTurn(state);
    if (!enemyTurn.ok) {
      log = appendEntry(log, 'error', `${enemyName} turn rejected: ${enemyTurn.error}`);
      break;
    }
    state = enemyTurn.value.state;
    const enemyLine = describeTransition(beforeEnemyTurn, state, `${enemyName} acts`);
    log = appendEntry(log, enemyLine.kind, enemyLine.text);
    steps += 1;

    if (evaluateCombat(state) !== 'ongoing') {
      break;
    }

    // If runEnemyTurn did not already end the turn (no turn-end event),
    // we must advance the turn manually to give the next combatant a chance.
    if (!turnWasEnded(enemyTurn.value.events)) {
      const beforeAdvance = state;
      const advanced = endTurn(state);
      if (!advanced.ok) {
        log = appendEntry(log, 'error', `Turn advance rejected: ${advanced.error}`);
        break;
      }
      state = advanced.value;
      const advanceLine = describeTransition(beforeAdvance, state, 'Turn ends');
      log = appendEntry(log, 'turn', advanceLine.text);
      steps += 1;
    }
  }

  const outcome = evaluateCombat(state);
  if (outcome !== 'ongoing' && priorOutcome === 'ongoing') {
    log = appendEntry(log, 'outcome', outcome === 'player-win' ? 'Victory' : 'Defeat');
  }

  return { state, log, outcome, error: null };
}
