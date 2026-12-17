/**
 * View entry point: wiring only (design-view D10).
 *
 * Order matters: the React root is mounted and the HUD shell is rendered *before*
 * awaiting the PixiJS application, otherwise the first paint is blank. One
 * controller, one projection instance shared by the controller and the input
 * mapper, one canvas render and one React render per dispatch.
 */

import { combatantAt, combatantsOnBoard, getActiveCombatant } from '@sufob/kernel';
import type { Cell, CombatState } from '@sufob/kernel';
import { createRoot } from 'react-dom/client';
import { CanvasController } from './canvas/CanvasController';
import { buildCanvasSnapshot } from './canvas/snapshot';
import { createFightSetup } from './game/fight-setup';
import { applyCommand } from './game/game-loop';
import type { LogEntry } from './game/log';
import { HudRoot } from './hud/HudRoot';
import { buildHudViewModel } from './hud/view-model';
import type { HudStatus } from './hud/view-model';
import { mapKey, mapPointer } from './input/InputMapper';
import type { InputContext } from './input/InputMapper';
import type { CombatCommand } from './input/commands';
import { createOrthogonalProjection } from './projection';
import type { Projection } from './projection';

/** ADR-002 §2.2: a positive integer view constant, initially 64. */
const TILE_SIZE = 64;

const canvasRootCandidate = document.getElementById('canvas-root');
const hudRootCandidate = document.getElementById('hud-root');

if (canvasRootCandidate === null || hudRootCandidate === null) {
  throw new Error('SUFOB view: missing #canvas-root or #hud-root mount element');
}

const canvasRoot: HTMLElement = canvasRootCandidate;
const hudRootElement: HTMLElement = hudRootCandidate;

const hudRoot = createRoot(hudRootElement);

let status: HudStatus = { kind: 'starting' };
let state: CombatState | null = null;
let log: readonly LogEntry[] = [];
let selectedSpellId: string | null = null;
let previewTarget: Cell | null = null;
let dragging = false;
let draggedPath: Cell[] = [];
let projection: Projection | null = null;
let controller: CanvasController | null = null;

function renderHud(): void {
  const view = state === null ? null : buildHudViewModel(state, selectedSpellId, previewTarget);

  hudRoot.render(
    <HudRoot
      view={view}
      log={log}
      selectedSpellId={selectedSpellId}
      status={status}
      onSelectSpell={selectSpell}
      onEndTurn={endTurn}
    />
  );
}

function canIssueCommands(current: CombatState): boolean {
  return buildHudViewModel(current, selectedSpellId, previewTarget).canIssueCommands;
}

function inputContext(current: CombatState): InputContext | null {
  const activeProjection = projection;
  if (activeProjection === null) {
    return null;
  }

  const viewModel = buildHudViewModel(current, selectedSpellId, previewTarget);

  // Get the active combatant's cell
  const activeResult = getActiveCombatant(current);
  let activeCell: Cell = { x: 0, y: 0 };
  if (activeResult.ok) {
    const activeCombatant = activeResult.value;
    const onBoard = combatantsOnBoard(current.board).find((c) => c.id === activeCombatant.id);
    if (onBoard !== undefined) {
      activeCell = onBoard.cell;
    }
  }

  return {
    projection: activeProjection,
    playerId: current.playerId,
    selectedSpellId,
    occupantAt: (cell) => {
      const occupantId = combatantAt(current.board, cell);
      if (occupantId === undefined) {
        return undefined;
      }
      const occupant = current.combatants.find((combatant) => combatant.id === occupantId);
      return {
        id: occupantId,
        living: occupant !== undefined && occupant.character.currentHp > 0,
      };
    },
    // Movement fields (computed by view model)
    reachableCells: new Set(viewModel.reachableCells.map((c) => `${c.x},${c.y}`)),
    activeCell,
    movementMode: previewTarget !== null ? 'preview' : 'idle',
    previewTarget,
    previewPath: viewModel.previewPath,
    currentMp: viewModel.mp,
  };
}

/**
 * One dispatch = one kernel transition (plus the enemy phase it triggers) = one
 * canvas render and one React render.
 */
function dispatch(command: CombatCommand): void {
  if (command.kind === 'selectSpell') {
    selectedSpellId = selectedSpellId === command.spellId ? null : command.spellId;
    renderHud();
    return;
  }

  const current = state;
  const canvas = controller;
  if (current === null || canvas === null || !canIssueCommands(current)) {
    return;
  }

  const result = applyCommand({ state: current, log, command });
  state = result.state;
  log = result.log;
  // Clear preview after any command execution
  previewTarget = null;

  // Recompute view model for new state to get reachable/preview
  const viewModel = buildHudViewModel(result.state, selectedSpellId, previewTarget);
  canvas.render(
    buildCanvasSnapshot(result.state, [...viewModel.reachableCells], [...viewModel.previewPath])
  );
  renderHud();
}

function selectSpell(spellId: string): void {
  dispatch({ kind: 'selectSpell', spellId });
}

function endTurn(): void {
  dispatch({ kind: 'endTurn' });
}

function handlePick(point: { readonly x: number; readonly y: number }): void {
  const current = state;
  if (current === null || !canIssueCommands(current)) {
    return;
  }
  const ctx = inputContext(current);
  if (ctx === null) {
    return;
  }

  const mapping = mapPointer(point.x, point.y, ctx);
  if (mapping === null) {
    return;
  }

  const cell = mapping.cell;

  // With a spell selected, only cast commands are allowed; movement previews are
  // never created or confirmed.
  if (selectedSpellId !== null) {
    if (mapping.command !== null) {
      dispatch(mapping.command);
    }
    return;
  }

  // Pressing the active combatant's cell starts a click-drag and never dispatches.
  if (cellsEqual(cell, ctx.activeCell)) {
    dragging = true;
    draggedPath = [];
    previewTarget = null;
    renderHud();
    updateCanvasPreview();
    return;
  }

  if (ctx.movementMode === 'idle') {
    // Enter a two-click preview only for a reachable, non-active cell.
    if (isReachable(cell, ctx.reachableCells)) {
      previewTarget = cell;
      renderHud();
      updateCanvasPreview();
    }
    return;
  }

  if (ctx.movementMode === 'preview') {
    if (ctx.previewTarget !== null && cellsEqual(cell, ctx.previewTarget)) {
      // Confirm only when the mapper produced a command; otherwise cancel the
      // preview so an invalid/over-budget target cannot leave it stuck.
      if (mapping.command !== null) {
        dispatch(mapping.command);
      } else {
        previewTarget = null;
        renderHud();
        updateCanvasPreview();
      }
      return;
    }

    // Clicking a different cell replaces the preview only when it is a
    // reachable, non-active cell; anything else cancels the preview.
    if (isReachable(cell, ctx.reachableCells)) {
      previewTarget = cell;
    } else {
      previewTarget = null;
    }
    renderHud();
    updateCanvasPreview();
  }
}

function cellsAreAdjacent(a: Cell, b: Cell): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

/**
 * Appends or backtracks one step of the drag path and repaints the canvas with
 * `draggedPath` as the preview overlay. The HUD is untouched: a drag never sets
 * `previewTarget`, so the HUD preview stays empty.
 */
function handlePointerMove(point: { readonly x: number; readonly y: number }): void {
  if (!dragging) {
    return;
  }
  const current = state;
  const activeProjection = projection;
  if (current === null || activeProjection === null) {
    return;
  }

  const cell = activeProjection.screenToGrid(point.x, point.y);
  if (cell === null) {
    return;
  }

  const ctx = inputContext(current);
  if (ctx === null) {
    return;
  }

  const tip = draggedPath.length === 0 ? ctx.activeCell : draggedPath[draggedPath.length - 1]!;
  if (cellsEqual(cell, tip)) {
    return;
  }

  // Backtrack when the pointer returns to the cell before the tip.
  if (draggedPath.length >= 1) {
    const previous =
      draggedPath.length === 1 ? ctx.activeCell : draggedPath[draggedPath.length - 2]!;
    if (cellsEqual(cell, previous)) {
      draggedPath = draggedPath.slice(0, -1);
      updateDragPreview();
      return;
    }
  }

  if (
    cellsAreAdjacent(tip, cell) &&
    isReachable(cell, ctx.reachableCells) &&
    draggedPath.length < ctx.currentMp
  ) {
    draggedPath = [...draggedPath, cell];
    updateDragPreview();
  }
}

function updateDragPreview(): void {
  const current = state;
  const canvas = controller;
  if (current === null || canvas === null) {
    return;
  }
  const viewModel = buildHudViewModel(current, null, null);
  canvas.render(buildCanvasSnapshot(current, [...viewModel.reachableCells], [...draggedPath]));
}

/**
 * Emits a `move` command when the dragged path is structurally valid; otherwise
 * drops the drag and repaints with an empty preview (the reachable overlay stays).
 */
function handlePointerRelease(point: { readonly x: number; readonly y: number }): void {
  if (!dragging) {
    return;
  }
  dragging = false;

  const current = state;
  const activeProjection = projection;
  const ctx = current === null || activeProjection === null ? null : inputContext(current);

  let command: CombatCommand | null = null;
  if (ctx !== null) {
    const lastCell = draggedPath.length > 0 ? draggedPath[draggedPath.length - 1]! : null;
    const dragContext: InputContext = {
      ...ctx,
      movementMode: 'dragging',
      previewTarget: lastCell,
      previewPath: draggedPath,
    };
    const mapping = mapPointer(point.x, point.y, dragContext);
    command = mapping === null ? null : mapping.command;
  }

  draggedPath = [];
  previewTarget = null;

  if (command !== null) {
    dispatch(command);
    return;
  }

  updateCanvasPreview();
  renderHud();
}

function updateCanvasPreview(): void {
  const current = state;
  const canvas = controller;
  if (current === null || canvas === null) {
    return;
  }
  const viewModel = buildHudViewModel(current, selectedSpellId, previewTarget);
  canvas.render(
    buildCanvasSnapshot(current, [...viewModel.reachableCells], [...viewModel.previewPath])
  );
}

function handleKeyDown(event: KeyboardEvent): void {
  const current = state;
  if (current === null) {
    return;
  }
  const ctx = inputContext(current);
  if (ctx === null) {
    return;
  }

  const command = mapKey(event.key, ctx);
  if (command === null || !canIssueCommands(current)) {
    return;
  }
  // Space scrolls the page by default; only suppress it when it maps to a command.
  event.preventDefault();
  dispatch(command);
}

function cellsEqual(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function isReachable(cell: Cell, reachableCells: Set<string>): boolean {
  return reachableCells.has(`${cell.x},${cell.y}`);
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function boot(): Promise<void> {
  // The HUD shell must be visible before the renderer resolves.
  renderHud();

  const setup = createFightSetup();
  if (!setup.ok) {
    status = { kind: 'error', message: `Fight setup failed: ${setup.error}` };
    renderHud();
    return;
  }

  const { mapRules, state: initialState } = setup.value;

  state = initialState;
  projection = createOrthogonalProjection({
    originX: 0,
    originY: 0,
    tileSize: TILE_SIZE,
    width: mapRules.width,
    height: mapRules.height,
  });

  const canvasController = new CanvasController({
    mapRules,
    tileSize: TILE_SIZE,
    onPick: handlePick,
    onPointerMove: handlePointerMove,
    onPointerRelease: handlePointerRelease,
  });

  try {
    await canvasController.mount(canvasRoot);
  } catch (error) {
    status = { kind: 'error', message: `Renderer failed to start: ${describeError(error)}` };
    renderHud();
    return;
  }

  controller = canvasController;
  status = { kind: 'ready' };

  const initialView = buildHudViewModel(initialState, null, null);
  canvasController.render(buildCanvasSnapshot(initialState, [...initialView.reachableCells], []));
  renderHud();

  window.addEventListener('keydown', handleKeyDown);
}

void boot();
