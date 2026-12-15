/**
 * The single canvas controller (ADR-001 §2.4 item 3, design-view D2).
 *
 * Owns one PixiJS `Application`, the ground tile objects and the entity
 * containers. It renders a derived `CanvasSnapshot`, holds no kernel state on
 * display objects and never picks a cell: a pointerdown is emitted as raw canvas
 * pixels and the caller owns `screenToGrid`.
 *
 * Depth order: tiles and entity containers are direct children of ONE sortable
 * `world` container, so `projection.zIndexFor` orders them globally. PixiJS sorts
 * only among siblings, so two sibling layers would render every tile before every
 * entity regardless of `zIndex`. `zIndex` is written when an object is created,
 * never per frame.
 *
 * Lifecycle: `mount()` must be called before any `render()`; `destroy()` is
 * terminal — after destroy the controller cannot be re-mounted (a new instance
 * must be created). This is by design; the view architecture creates the
 * controller once in `main.tsx`.
 */
import { Application, Container, Graphics, Text } from 'pixi.js';
import type { FederatedPointerEvent } from 'pixi.js';
import type { MapRules } from '@sufob/kernel';
import { createOrthogonalProjection } from '../projection';
import type { Projection } from '../projection';
import { tileCells } from './snapshot';
import type { CanvasCombatant, CanvasSnapshot } from './snapshot';

const BACKGROUND_COLOR = 0x0b0e11;
const FLOOR_COLOR = 0x1b2733;
const WALL_COLOR = 0x46586b;
const BORDER_COLOR = 0x0b0e11;
const PLAYER_COLOR = 0x3f8ddd;
const ENEMY_COLOR = 0xc9524a;
const ACTIVE_COLOR = 0xf2d64b;
const TEXT_COLOR = 0xe8eef5;
const ENTITY_PADDING = 8;
const DEFEATED_ALPHA = 0.35;

export type CanvasControllerOptions = {
  readonly mapRules: MapRules;
  readonly tileSize: number;
  /** Raw pointer position in canvas pixels. The caller owns screenToGrid. */
  readonly onPick: (point: { readonly x: number; readonly y: number }) => void;
};

export class CanvasController {
  readonly #options: CanvasControllerOptions;
  readonly #projection: Projection;
  #app: Application | null = null;
  #world: Container | null = null;
  #tiles: Graphics[] = [];
  #entities: Container[] = [];
  #renderedMapId: string | null = null;
  #mounted = false;
  #destroyed = false;

  readonly #onPointerDown = (event: FederatedPointerEvent): void => {
    this.#options.onPick({ x: event.global.x, y: event.global.y });
  };

  constructor(options: CanvasControllerOptions) {
    this.#options = options;
    this.#projection = createOrthogonalProjection({
      originX: 0,
      originY: 0,
      tileSize: options.tileSize,
      width: options.mapRules.width,
      height: options.mapRules.height,
    });
  }

  /** Creates the PixiJS application and mounts its canvas into `container`. */
  async mount(container: HTMLElement): Promise<void> {
    if (this.#mounted || this.#destroyed) {
      return;
    }

    const { mapRules, tileSize } = this.#options;
    const app = new Application();

    await app.init({
      preference: 'webgl',
      width: mapRules.width * tileSize,
      height: mapRules.height * tileSize,
      backgroundColor: BACKGROUND_COLOR,
      antialias: false,
      resolution: 1,
      autoDensity: false,
    });

    const world = new Container();
    world.sortableChildren = true;
    app.stage.addChild(world);

    app.stage.eventMode = 'static';
    app.stage.on('pointerdown', this.#onPointerDown);

    container.appendChild(app.canvas);

    this.#app = app;
    this.#world = world;
    this.#mounted = true;
  }

  /**
   * Rebuilds the board (once per map) and the entity containers from the
   * snapshot. A no-op before `mount` and after `destroy`.
   */
  render(snapshot: CanvasSnapshot): void {
    if (this.#destroyed || !this.#mounted) {
      return;
    }
    this.#renderTiles(snapshot);
    this.#renderEntities(snapshot);
  }

  /** Idempotent: removes the canvas, the display objects and the caches. */
  destroy(): void {
    if (this.#destroyed) {
      return;
    }
    this.#destroyed = true;

    this.#clearEntities();
    this.#tiles = [];
    this.#renderedMapId = null;

    const app = this.#app;
    this.#app = null;
    this.#world = null;
    this.#mounted = false;

    if (app !== null) {
      app.stage.off('pointerdown', this.#onPointerDown);
      app.destroy({ removeView: true }, { children: true });
    }
  }

  #renderTiles(snapshot: CanvasSnapshot): void {
    const world = this.#world;
    if (world === null || this.#renderedMapId === snapshot.mapId) {
      return;
    }

    for (const tile of this.#tiles) {
      world.removeChild(tile);
      tile.destroy();
    }
    this.#tiles = [];

    const { mapRules, tileSize } = this.#options;

    for (const cell of tileCells({ width: snapshot.width, height: snapshot.height })) {
      const index = cell.y * snapshot.width + cell.x;
      const blocked = mapRules.collision[index] === 1;
      const point = this.#projection.gridToScreen(cell);

      const tile = new Graphics();
      tile
        .rect(0, 0, tileSize, tileSize)
        .fill(blocked ? WALL_COLOR : FLOOR_COLOR)
        .stroke({ width: 1, color: BORDER_COLOR });
      tile.position.set(point.x, point.y);
      tile.zIndex = this.#projection.zIndexFor(cell, 'ground');

      world.addChild(tile);
      this.#tiles.push(tile);
    }

    this.#renderedMapId = snapshot.mapId;
  }

  #renderEntities(snapshot: CanvasSnapshot): void {
    const world = this.#world;
    if (world === null) {
      return;
    }

    this.#clearEntities();

    for (const combatant of snapshot.combatants) {
      const container = this.#createEntity(combatant);
      world.addChild(container);
      this.#entities.push(container);
    }
  }

  #createEntity(combatant: CanvasCombatant): Container {
    const { tileSize } = this.#options;
    const point = this.#projection.gridToScreen(combatant.cell);

    const container = new Container();
    container.position.set(point.x, point.y);
    container.zIndex = this.#projection.zIndexFor(combatant.cell, 'entity');
    container.alpha = combatant.defeated ? DEFEATED_ALPHA : 1;

    const body = new Graphics();
    body
      .rect(
        ENTITY_PADDING,
        ENTITY_PADDING,
        tileSize - ENTITY_PADDING * 2,
        tileSize - ENTITY_PADDING * 2
      )
      .fill(combatant.isPlayer ? PLAYER_COLOR : ENEMY_COLOR);
    if (combatant.isActive) {
      body
        .rect(
          ENTITY_PADDING / 2,
          ENTITY_PADDING / 2,
          tileSize - ENTITY_PADDING,
          tileSize - ENTITY_PADDING
        )
        .stroke({ width: 2, color: ACTIVE_COLOR });
    }

    const label = new Text({
      text: `${combatant.name}\nHP ${combatant.hp}/${combatant.maxHp}\nAP ${combatant.ap} · MP ${combatant.mp}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 10,
        lineHeight: 12,
        fill: TEXT_COLOR,
      },
    });
    label.position.set(ENTITY_PADDING + 2, ENTITY_PADDING + 2);

    container.addChild(body);
    container.addChild(label);
    return container;
  }

  #clearEntities(): void {
    const world = this.#world;
    for (const entity of this.#entities) {
      if (world !== null) {
        world.removeChild(entity);
      }
      entity.destroy({ children: true });
    }
    this.#entities = [];
  }
}
