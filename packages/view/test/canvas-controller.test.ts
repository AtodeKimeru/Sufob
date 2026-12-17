import type { Cell } from '@sufob/kernel';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCanvasSnapshot } from '../src/canvas/snapshot';
import { CanvasController } from '../src/canvas/CanvasController';
import { createFightSetup } from '../src/game/fight-setup';

type GraphicsRecord = {
  readonly ops: string[];
  zIndex: number;
};

type TextRecord = {
  readonly value: string;
  x: number;
  y: number;
};

type ContainerRecord = {
  readonly kind: 'container';
  readonly children: unknown[];
  readonly record?: GraphicsRecord;
  zIndex: number;
  emit: (event: string, payload: unknown) => void;
};

const pixi = vi.hoisted(() => ({
  graphics: [] as GraphicsRecord[],
  texts: [] as TextRecord[],
  containers: [] as ContainerRecord[],
  applications: [] as Array<{ readonly stage: ContainerRecord }>,
}));

vi.mock('pixi.js', () => {
  class Container {
    readonly kind = 'container';
    sortableChildren = false;
    zIndex = 0;
    alpha = 1;
    x = 0;
    y = 0;
    eventMode = 'none';
    readonly children: unknown[] = [];
    readonly #handlers = new Map<string, Set<(payload: unknown) => void>>();
    readonly position = {
      set: (x: number, y: number): void => {
        this.x = x;
        this.y = y;
      },
    };

    constructor() {
      pixi.containers.push(this as unknown as ContainerRecord);
    }

    addChild(child: unknown): void {
      this.children.push(child);
    }

    removeChild(child: unknown): void {
      const index = this.children.indexOf(child);
      if (index >= 0) {
        this.children.splice(index, 1);
      }
    }

    on(event: string, handler: (payload: unknown) => void): void {
      let handlers = this.#handlers.get(event);
      if (handlers === undefined) {
        handlers = new Set();
        this.#handlers.set(event, handlers);
      }
      handlers.add(handler);
    }

    off(event: string, handler: (payload: unknown) => void): void {
      this.#handlers.get(event)?.delete(handler);
    }

    emit(event: string, payload: unknown): void {
      for (const handler of this.#handlers.get(event) ?? []) {
        handler(payload);
      }
    }

    destroy(_options?: unknown): void {
      void _options;
    }
  }

  class Graphics {
    x = 0;
    y = 0;
    readonly position = {
      set: (x: number, y: number): void => {
        this.x = x;
        this.y = y;
      },
    };
    readonly record: GraphicsRecord;

    constructor() {
      this.record = { ops: [], zIndex: 0 };
      pixi.graphics.push(this.record);
    }

    get zIndex(): number {
      return this.record.zIndex;
    }

    set zIndex(value: number) {
      this.record.zIndex = value;
    }

    rect(x: number, y: number, width: number, height: number): this {
      this.record.ops.push(`rect:${x},${y},${width},${height}`);
      return this;
    }

    fill(_options?: unknown): this {
      this.record.ops.push('fill');
      return this;
    }

    stroke(_options?: unknown): this {
      this.record.ops.push('stroke');
      return this;
    }

    circle(x: number, y: number, radius: number): this {
      this.record.ops.push(`circle:${x},${y},${radius}`);
      return this;
    }

    moveTo(x: number, y: number): this {
      this.record.ops.push(`moveTo:${x},${y}`);
      return this;
    }

    lineTo(x: number, y: number): this {
      this.record.ops.push(`lineTo:${x},${y}`);
      return this;
    }

    addChild(child: unknown): void {
      this.record.ops.push(`addChild:${(child as TextRecord).value}`);
    }

    destroy(_options?: unknown): void {
      void _options;
    }
  }

  class Text {
    x = 0;
    y = 0;
    readonly anchor = {
      set: (_x: number, _y: number): void => {
        void _x;
        void _y;
      },
    };
    readonly position: { readonly set: (x: number, y: number) => void };
    readonly record: TextRecord;
    readonly value: string;

    constructor(options: { readonly text: string }) {
      this.value = options.text;
      this.record = { value: options.text, x: 0, y: 0 };
      pixi.texts.push(this.record);
      this.position = {
        set: (x: number, y: number): void => {
          this.x = x;
          this.y = y;
          this.record.x = x;
          this.record.y = y;
        },
      };
    }

    destroy(_options?: unknown): void {
      void _options;
    }
  }

  class Application {
    readonly stage = new Container();
    readonly canvas = { id: 'fake-canvas' };

    constructor() {
      pixi.applications.push(this as unknown as { readonly stage: ContainerRecord });
    }

    async init(_options: unknown): Promise<void> {
      void _options;
      await Promise.resolve();
    }

    destroy(_options?: unknown, _rendererOptions?: unknown): void {
      void _options;
      void _rendererOptions;
    }
  }

  return { Application, Container, Graphics, Text };
});

function fightSetup() {
  const setup = createFightSetup();
  if (!setup.ok) {
    throw new Error(`fight setup failed: ${setup.error}`);
  }
  return setup.value;
}

function ignorePick(_point: { readonly x: number; readonly y: number }): void {
  void _point;
}

function fakeRoot(): HTMLElement {
  const root = {
    appendChild: (_node: unknown): void => {
      void _node;
    },
  };
  return root as unknown as HTMLElement;
}

describe('CanvasController movement overlays', () => {
  beforeEach(() => {
    pixi.graphics.length = 0;
    pixi.texts.length = 0;
    pixi.containers.length = 0;
    pixi.applications.length = 0;
  });

  it('draws nothing before mount', () => {
    const { mapRules, state } = fightSetup();
    const controller = new CanvasController({ mapRules, tileSize: 64, onPick: ignorePick });

    controller.render(buildCanvasSnapshot(state, [{ x: 1, y: 2 }], [{ x: 2, y: 2 }]));

    expect(pixi.applications).toHaveLength(0);
    expect(pixi.containers).toHaveLength(0);
    expect(pixi.graphics).toHaveLength(0);
  });

  it('draws a reachable highlight per cell and a numbered marker per preview cell', async () => {
    const { mapRules, state } = fightSetup();
    const controller = new CanvasController({ mapRules, tileSize: 64, onPick: ignorePick });
    await controller.mount(fakeRoot());

    const reachableCells: readonly Cell[] = [
      { x: 1, y: 2 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ];
    const previewPath: readonly Cell[] = [
      { x: 1, y: 1 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ];

    controller.render(buildCanvasSnapshot(state, reachableCells, previewPath));

    const reachableOverlay = pixi.graphics.find(
      (record) =>
        record.ops.some((op) => op.startsWith('rect:')) &&
        record.ops.includes('fill') &&
        !record.ops.includes('stroke')
    );
    expect(reachableOverlay).toBeDefined();
    expect(reachableOverlay?.ops.filter((op) => op.startsWith('rect:'))).toHaveLength(3);
    expect(reachableOverlay?.ops).toHaveLength(6);

    const previewOverlay = pixi.graphics.find((record) =>
      record.ops.some((op) => op.startsWith('moveTo:'))
    );
    expect(previewOverlay).toBeDefined();
    expect(previewOverlay?.ops.filter((op) => op.startsWith('lineTo:'))).toHaveLength(2);
    expect(previewOverlay?.ops.filter((op) => op.startsWith('circle:'))).toHaveLength(3);
    expect(previewOverlay?.ops).toContain('stroke');
    expect(previewOverlay?.ops.filter((op) => op.startsWith('addChild:'))).toEqual([
      'addChild:1',
      'addChild:2',
      'addChild:3',
    ]);
    expect(pixi.texts.map((text) => text.value)).toEqual(expect.arrayContaining(['1', '2', '3']));

    // 36 ground tiles + 2 overlays + 2 combatant containers.
    expect(pixi.containers[1]?.children).toHaveLength(40);
  });

  it('clears both overlays when a later snapshot carries none', async () => {
    const { mapRules, state } = fightSetup();
    const controller = new CanvasController({ mapRules, tileSize: 64, onPick: ignorePick });
    await controller.mount(fakeRoot());

    controller.render(
      buildCanvasSnapshot(
        state,
        [{ x: 1, y: 2 }],
        [
          { x: 1, y: 1 },
          { x: 1, y: 0 },
        ]
      )
    );
    expect(pixi.containers[1]?.children).toHaveLength(36 + 1 + 1 + 2);

    controller.render(buildCanvasSnapshot(state));
    expect(pixi.containers[1]?.children).toHaveLength(36 + 2);
  });

  it('gives both overlays a zIndex above every tile and entity slot', async () => {
    const { mapRules, state } = fightSetup();
    const controller = new CanvasController({ mapRules, tileSize: 64, onPick: ignorePick });
    await controller.mount(fakeRoot());

    const reachableCells: readonly Cell[] = [
      { x: 1, y: 2 },
      { x: 1, y: 1 },
    ];
    const previewPath: readonly Cell[] = [
      { x: 1, y: 1 },
      { x: 1, y: 0 },
    ];

    controller.render(buildCanvasSnapshot(state, reachableCells, previewPath));

    const reachableOverlay = pixi.graphics.find(
      (record) =>
        record.ops.some((op) => op.startsWith('rect:')) &&
        record.ops.includes('fill') &&
        !record.ops.includes('stroke')
    );
    const previewOverlay = pixi.graphics.find((record) =>
      record.ops.some((op) => op.startsWith('moveTo:'))
    );
    expect(reachableOverlay).toBeDefined();
    expect(previewOverlay).toBeDefined();

    const world = pixi.containers[1]!;
    const boardZIndexes = world.children
      .map((child) => child as { readonly record?: GraphicsRecord; readonly zIndex: number })
      .filter((child) => child.record !== reachableOverlay && child.record !== previewOverlay)
      .map((child) => child.zIndex);
    const maxBoardZIndex = Math.max(...boardZIndexes);
    // 6x6 board: the last cell's entity slot is (36 - 1) * 2 + 1 = 71.
    const maxCellSlot = (6 * 6 - 1) * 2 + 1;

    expect(maxBoardZIndex).toBeLessThanOrEqual(maxCellSlot);
    expect(reachableOverlay?.zIndex).toBe(maxCellSlot + 1);
    expect(previewOverlay?.zIndex).toBe(maxCellSlot + 2);
    expect(reachableOverlay?.zIndex).toBeGreaterThan(maxBoardZIndex);
    expect(previewOverlay?.zIndex).toBeGreaterThan(maxBoardZIndex);
  });

  it('forwards stage pointermove and pointerup as raw canvas pixels', async () => {
    const { mapRules, state } = fightSetup();
    const moves: Array<{ readonly x: number; readonly y: number }> = [];
    const releases: Array<{ readonly x: number; readonly y: number }> = [];

    const controller = new CanvasController({
      mapRules,
      tileSize: 64,
      onPick: ignorePick,
      onPointerMove: (point) => moves.push(point),
      onPointerRelease: (point) => releases.push(point),
    });
    await controller.mount(fakeRoot());
    controller.render(buildCanvasSnapshot(state));

    const stage = pixi.applications[0]!.stage;
    stage.emit('pointermove', { global: { x: 128, y: 64 } });
    stage.emit('pointerup', { global: { x: 256, y: 192 } });

    expect(moves).toEqual([{ x: 128, y: 64 }]);
    expect(releases).toEqual([{ x: 256, y: 192 }]);

    controller.destroy();
    stage.emit('pointermove', { global: { x: 0, y: 0 } });
    stage.emit('pointerup', { global: { x: 0, y: 0 } });
    expect(moves).toHaveLength(1);
    expect(releases).toHaveLength(1);
  });
});
