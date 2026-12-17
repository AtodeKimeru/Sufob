/**
 * Headless manual playtest for the SUF-58 view movement flow.
 *
 * Run from the repository root:
 *   npx tsx openspec/changes/combat-movement-commands/scripts/playtest-view-movement.mts
 *
 * Imports the kernel through the same entry point the view uses so that the
 * board WeakMap keyed by object identity is shared between both sides.
 */
import { createFightSetup } from '../../../../packages/view/src/game/fight-setup.ts';
import { applyCommand } from '../../../../packages/view/src/game/game-loop.ts';
import { buildHudViewModel } from '../../../../packages/view/src/hud/view-model.ts';
import { mapPointer } from '../../../../packages/view/src/input/InputMapper.ts';
import { createOrthogonalProjection } from '../../../../packages/view/src/projection.ts';
import { combatantsOnBoard } from '../../../../packages/view/node_modules/@sufob/kernel/dist/index.js';
import type { Cell, CombatState } from '../../../../packages/kernel/src/index.ts';

const setup = createFightSetup();
if (!setup.ok) {
  throw new Error(`setup failed: ${setup.error}`);
}

const projection = createOrthogonalProjection({
  originX: 0,
  originY: 0,
  tileSize: 48,
  width: 6,
  height: 6,
});

function center(cell: Cell): { px: number; py: number } {
  return { px: cell.x * 48 + 24, py: cell.y * 48 + 24 };
}

function cellOf(state: CombatState, id: string): Cell {
  const found = combatantsOnBoard(state.board).find((c: { id: string; cell: Cell }) => c.id === id);
  if (found === undefined) throw new Error(`missing ${id}`);
  return found.cell;
}

function contextFor(
  state: CombatState,
  vm: ReturnType<typeof buildHudViewModel>,
  overrides: {
    movementMode: 'idle' | 'preview' | 'dragging';
    previewTarget?: Cell | null;
    previewPath?: readonly Cell[];
  }
) {
  return {
    projection,
    playerId: state.playerId,
    selectedSpellId: null,
    occupantAt: () => undefined,
    reachableCells: new Set(vm.reachableCells.map((c) => `${c.x},${c.y}`)),
    activeCell: cellOf(state, state.playerId),
    movementMode: overrides.movementMode,
    previewTarget: overrides.previewTarget ?? null,
    previewPath: overrides.previewPath ?? [],
    currentMp: vm.mp,
  };
}

let state = setup.value.state;
const initialVm = buildHudViewModel(state, null, null);
console.log('Active cell:', cellOf(state, state.playerId));
console.log('MP:', initialVm.mp, 'maxMp:', initialVm.maxMp, 'reachable:', initialVm.reachableCells.length);

// Preview for (1,0)
const target: Cell = { x: 1, y: 0 };
const previewVm = buildHudViewModel(state, null, target);
console.log('Preview target:', target, 'previewPath:', previewVm.previewPath, 'cost:', previewVm.previewMpCost);

// Two-click: first click returns no command, second click confirms
const ctxIdle = contextFor(state, initialVm, { movementMode: 'idle' });
const p1 = center(target);
const firstClick = mapPointer(p1.px, p1.py, ctxIdle);
console.log('Two-click step 1: cell', firstClick?.cell, 'command:', firstClick?.command);
const ctxPreview = contextFor(state, previewVm, {
  movementMode: 'preview',
  previewTarget: target,
  previewPath: previewVm.previewPath,
});
const secondClick = mapPointer(p1.px, p1.py, ctxPreview);
console.log('Two-click step 2: command:', secondClick?.command);
if (secondClick?.command?.kind !== 'move') throw new Error('two-click did not emit move');
const afterTwoClick = applyCommand({ state, log: [], command: secondClick.command });
state = afterTwoClick.state;
console.log(
  'After two-click move: MP',
  buildHudViewModel(state, null, null).mp,
  'cell',
  cellOf(state, state.playerId),
  'log:',
  state && afterTwoClick.log.map((e) => ({ seq: e.seq, kind: e.kind, text: e.text }))
);

// Click-drag one step from active cell (1,0) to (1,1) — but (1,1) is adjacent to (1,0)
// fresh state for drag to keep numbers clear
state = setup.value.state;
const dragTarget: Cell = { x: 1, y: 1 };
const dragVm = buildHudViewModel(state, null, null);
const dragCtx = contextFor(state, dragVm, {
  movementMode: 'dragging',
  previewPath: [dragTarget],
});
const dragRelease = mapPointer(center(dragTarget).px, center(dragTarget).py, dragCtx);
if (dragRelease?.command?.kind !== 'move') throw new Error('drag did not emit move');
const afterDrag = applyCommand({ state, log: [], command: dragRelease.command });
state = afterDrag.state;
console.log(
  'Click-drag move: path',
  dragRelease.command.path,
  'MP',
  buildHudViewModel(state, null, null).mp,
  'log:',
  afterDrag.log.map((e) => ({ seq: e.seq, kind: e.kind, text: e.text }))
);

// Drag path longer than currentMp is rejected by the mapper
state = setup.value.state;
const budgetVm = buildHudViewModel(state, null, null);
const overBudgetPath: Cell[] = [
  { x: 1, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 1 },
];
const overBudgetCtx = contextFor(state, budgetVm, {
  movementMode: 'dragging',
  previewPath: overBudgetPath,
});
const overBudget = mapPointer(
  center(overBudgetPath[overBudgetPath.length - 1]!).px,
  center(overBudgetPath[overBudgetPath.length - 1]!).py,
  overBudgetCtx
);
console.log('Over-budget drag (length 4, MP 3): command:', overBudget?.command);
if (overBudget?.command !== null) throw new Error('over-budget drag should emit no command');

// Unreachable preview target yields an empty preview and no confirmation
const unreachableTarget: Cell = { x: 5, y: 5 };
const unreachableVm = buildHudViewModel(state, null, unreachableTarget);
console.log(
  'Unreachable preview target: path',
  unreachableVm.previewPath,
  'cost',
  unreachableVm.previewMpCost
);
const unreachableCtx = contextFor(state, unreachableVm, {
  movementMode: 'preview',
  previewTarget: unreachableTarget,
  previewPath: unreachableVm.previewPath,
});
const unreachableConfirm = mapPointer(
  center(unreachableTarget).px,
  center(unreachableTarget).py,
  unreachableCtx
);
console.log('Unreachable confirm command:', unreachableConfirm?.command);
if (unreachableConfirm?.command !== null) throw new Error('unreachable confirm should emit no command');

// Invalid move applied to the loop (blocked pillar cell (2,2))
const invalid = applyCommand({
  state,
  log: [],
  command: { kind: 'move', path: [{ x: 2, y: 2 }] },
});
console.log(
  'Invalid move error:',
  invalid.error,
  'state unchanged:',
  invalid.state === state,
  'log:',
  invalid.log.map((e) => ({ seq: e.seq, kind: e.kind, text: e.text }))
);

// Move while an enemy is active is rejected (state with the enemy index active)
const enemyTurnState: CombatState = { ...setup.value.state, activeIndex: 1 };
const activeEnemyId = enemyTurnState.turnOrder[enemyTurnState.activeIndex]!;
console.log('Enemy-turn active combatant:', activeEnemyId);
const enemyTurnMove = applyCommand({
  state: enemyTurnState,
  log: [],
  command: { kind: 'move', path: [{ x: 1, y: 1 }] },
});
console.log(
  'Move on enemy turn:',
  enemyTurnMove.error,
  'state unchanged:',
  enemyTurnMove.state === enemyTurnState
);
if (enemyTurnMove.error !== 'not-active-combatant-turn' || enemyTurnMove.state !== enemyTurnState) {
  throw new Error('enemy-turn move should be rejected with state unchanged');
}

// Enemy phase resolves and returns control to the player
const finalOutcome = applyCommand({
  state: setup.value.state,
  log: [],
  command: { kind: 'endTurn' },
});
console.log('End turn outcome:', finalOutcome.outcome, 'logs:');
for (const entry of finalOutcome.log) console.log(' ', `${entry.kind}:${entry.text}`);

console.log('VIEW MOVEMENT PLAYTEST PASSED');
