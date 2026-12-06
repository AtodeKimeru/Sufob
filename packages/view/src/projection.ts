import type { Cell } from '@sufob/kernel';

export interface OrthogonalProjectionConfig {
  readonly originX: number;
  readonly originY: number;
  readonly tileSize: number;
  readonly width: number;
  readonly height: number;
}

export interface Projection {
  readonly gridToScreen: (cell: Cell) => { readonly x: number; readonly y: number };
  readonly screenToGrid: (px: number, py: number) => Cell | null;
  readonly depthKey: (cell: Cell) => number;
}

export function createOrthogonalProjection(config: OrthogonalProjectionConfig): Projection {
  const { originX, originY, tileSize, width, height } = config;

  if (tileSize <= 0) {
    throw new Error('Orthogonal projection tileSize must be positive');
  }

  const gridToScreen = (cell: Cell): { x: number; y: number } => ({
    x: originX + cell.x * tileSize,
    y: originY + cell.y * tileSize,
  });

  const screenToGrid = (px: number, py: number): Cell | null => {
    const cell: Cell = {
      x: Math.floor((px - originX) / tileSize),
      y: Math.floor((py - originY) / tileSize),
    };
    const inBounds = cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height;
    return inBounds ? cell : null;
  };

  const depthKey = (cell: Cell): number => cell.y * width + cell.x;

  return { gridToScreen, screenToGrid, depthKey };
}
