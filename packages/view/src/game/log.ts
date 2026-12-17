/**
 * Combat log derivation (design-view D6).
 *
 * The kernel exposes no event list for player commands, so a log line is derived
 * from the observable delta between two `CombatState` values plus an action label.
 * `describeTransition` never assumes a damage formula or a spell effect, so it
 * stays correct whatever fixed damage the kernel picks.
 *
 * Pure: no clock, no randomness, no I/O, no mutation.
 */

import type { Cell, CombatState } from '@sufob/kernel';

export type LogKind = 'cast' | 'move' | 'turn' | 'damage' | 'error' | 'outcome' | 'info';

export type LogEntry = {
  readonly seq: number;
  readonly kind: LogKind;
  readonly text: string;
};

/** Appends one entry; `seq` is the 1-based position in the log. */
export function appendEntry(
  log: readonly LogEntry[],
  kind: LogKind,
  text: string
): readonly LogEntry[] {
  return [...log, { seq: log.length + 1, kind, text }];
}

function nameOf(state: CombatState, id: string | undefined): string {
  if (id === undefined) {
    return 'Combatant';
  }
  const combatant = state.combatants.find((candidate) => candidate.id === id);
  return combatant === undefined ? id : combatant.character.name;
}

/**
 * One human-readable line describing what changed between `before` and `after`.
 *
 * Kind precedence, derived only from observable facts:
 * - any combatant's AP decreased → `'cast'` (somebody paid for a spell),
 * - else any combatant's MP decreased → `'move'` (somebody moved),
 * - else any combatant's HP changed → `'damage'`,
 * - else the active combatant or the round changed → `'turn'`,
 * - else `'info'`.
 *
 * When `movePath` is provided (a successful `move`), the line also records the
 * traversed path and its MP cost, e.g. `path (1,1)→(1,0) · cost 2 MP`.
 */
export function describeTransition(
  before: CombatState,
  after: CombatState,
  label: string,
  movePath?: readonly Cell[]
): { readonly kind: LogKind; readonly text: string } {
  const facts: string[] = [];
  let hpChanged = false;
  let apSpent = false;
  let mpSpent = false;

  for (const afterCombatant of after.combatants) {
    const beforeCombatant = before.combatants.find(
      (candidate) => candidate.id === afterCombatant.id
    );
    if (beforeCombatant === undefined) {
      continue;
    }
    const hpBefore = beforeCombatant.character.currentHp;
    const hpAfter = afterCombatant.character.currentHp;
    if (hpBefore !== hpAfter) {
      hpChanged = true;
      facts.push(`${afterCombatant.character.name} HP ${hpBefore} → ${hpAfter}`);
    }
  }

  for (const afterCombatant of after.combatants) {
    const beforeCombatant = before.combatants.find(
      (candidate) => candidate.id === afterCombatant.id
    );
    if (beforeCombatant === undefined) {
      continue;
    }
    if (beforeCombatant.currentAp !== afterCombatant.currentAp) {
      if (afterCombatant.currentAp < beforeCombatant.currentAp) {
        apSpent = true;
      }
      facts.push(
        `${afterCombatant.character.name} AP ${beforeCombatant.currentAp} → ${afterCombatant.currentAp}`
      );
    }
    if (beforeCombatant.currentMp !== afterCombatant.currentMp) {
      if (afterCombatant.currentMp < beforeCombatant.currentMp) {
        mpSpent = true;
      }
      facts.push(
        `${afterCombatant.character.name} MP ${beforeCombatant.currentMp} → ${afterCombatant.currentMp}`
      );
    }
  }

  if (movePath !== undefined && movePath.length > 0) {
    const pathText = movePath.map((cell) => `(${cell.x},${cell.y})`).join('→');
    facts.push(`path ${pathText}`);
    facts.push(`cost ${movePath.length} MP`);
  }

  const activeBefore = before.turnOrder[before.activeIndex];
  const activeAfter = after.turnOrder[after.activeIndex];
  const activeChanged = activeBefore !== activeAfter;
  if (activeChanged) {
    facts.push(`${nameOf(after, activeAfter)}'s turn`);
  }

  const roundChanged = before.round !== after.round;
  if (roundChanged) {
    facts.push(`Round ${after.round}`);
  }

  let kind: LogKind = 'info';
  if (apSpent) {
    kind = 'cast';
  } else if (mpSpent) {
    kind = 'move';
  } else if (hpChanged) {
    kind = 'damage';
  } else if (activeChanged || roundChanged) {
    kind = 'turn';
  }

  return {
    kind,
    text: facts.length === 0 ? label : `${label}: ${facts.join(' · ')}`,
  };
}
