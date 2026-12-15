/**
 * View entry point: wiring only (design-view D10).
 *
 * Order matters: the React root is mounted and the HUD shell is rendered *before*
 * awaiting the PixiJS application, otherwise the first paint is blank. One
 * controller, one projection instance shared by the controller and the input
 * mapper, one canvas render and one React render per dispatch.
 */

import { combatantAt } from '@sufob/kernel';
import type { CombatState } from '@sufob/kernel';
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
let projection: Projection | null = null;
let controller: CanvasController | null = null;

function renderHud(): void {
  const view = state === null ? null : buildHudViewModel(state, selectedSpellId);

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
  return buildHudViewModel(current, selectedSpellId).canIssueCommands;
}

function inputContext(current: CombatState): InputContext | null {
  const activeProjection = projection;
  if (activeProjection === null) {
    return null;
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

  canvas.render(buildCanvasSnapshot(result.state));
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
  if (mapping === null || mapping.command === null) {
    return;
  }
  dispatch(mapping.command);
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

  canvasController.render(buildCanvasSnapshot(initialState));
  renderHud();

  window.addEventListener('keydown', handleKeyDown);
}

void boot();
