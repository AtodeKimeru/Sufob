import type { Cell } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import {
  createOrthogonalProjection,
  LAYER_ORDER,
  type LayerName,
  type Projection,
} from '../src/projection';

const config = {
  originX: 0,
  originY: 0,
  tileSize: 64,
  width: 5,
  height: 5,
};

function makeProjection(): Projection {
  return createOrthogonalProjection(config);
}

describe('createOrthogonalProjection', () => {
  it('maps grid cells to screen pixels', () => {
    const projection = makeProjection();

    expect(projection.gridToScreen({ x: 2, y: 3 })).toEqual({ x: 128, y: 192 });
  });

  it('maps screen pixels to cells using floored division', () => {
    const projection = makeProjection();

    expect(projection.screenToGrid(128, 192)).toEqual({ x: 2, y: 3 });
  });

  it('floors fractional pixel coordinates to the containing cell', () => {
    const projection = makeProjection();

    expect(projection.screenToGrid(127, 191)).toEqual({ x: 1, y: 2 });
  });

  it('returns null when the pixel is outside the map bounds', () => {
    const projection = makeProjection();

    expect(projection.screenToGrid(config.width * config.tileSize, 0)).toBeNull();
  });

  it('returns null for negative coordinates', () => {
    const projection = makeProjection();

    expect(projection.screenToGrid(-1, 0)).toBeNull();
  });

  it('computes the row-major depth key', () => {
    const projection = makeProjection();

    expect(projection.depthKey({ x: 2, y: 3 })).toBe(17);
  });

  it('round-trips a cell through screen coordinates', () => {
    const projection = makeProjection();
    const cell: Cell = { x: 1, y: 4 };

    const screen = projection.gridToScreen(cell);
    const back = projection.screenToGrid(screen.x, screen.y);

    expect(back).toEqual(cell);
  });

  it('keeps the ground and entity layer slots ordered', () => {
    expect(LAYER_ORDER.ground).toBe(0);
    expect(LAYER_ORDER.entity).toBe(1);
  });

  it('writes zIndexFor as depthKey * 2 + layer order', () => {
    const projection = makeProjection();
    const cell: Cell = { x: 2, y: 3 };

    expect(projection.zIndexFor(cell, 'ground')).toBe(projection.depthKey(cell) * 2);
    expect(projection.zIndexFor(cell, 'entity')).toBe(projection.depthKey(cell) * 2 + 1);
  });

  it('gives every cell of a map a unique depth key', () => {
    const projection = makeProjection();
    const keys = new Set<number>();

    for (let y = 0; y < config.height; y += 1) {
      for (let x = 0; x < config.width; x += 1) {
        keys.add(projection.depthKey({ x, y }));
      }
    }

    expect(keys.size).toBe(config.width * config.height);
  });

  it('gives every cell and layer of a map a unique zIndex', () => {
    const projection = makeProjection();
    const layers: readonly LayerName[] = ['ground', 'entity'];
    const values = new Set<number>();

    for (let y = 0; y < config.height; y += 1) {
      for (let x = 0; x < config.width; x += 1) {
        for (const layer of layers) {
          values.add(projection.zIndexFor({ x, y }, layer));
        }
      }
    }

    expect(values.size).toBe(config.width * config.height * layers.length);
  });
});
