import type { Cell } from '@sufob/kernel';

/**
 * Render layer slots for the depth-sort formula (ADR-001 §2.3, ADR-002 §2.2).
 *
 * The written `zIndex` is `depthKey(cell) * 2 + LAYER_ORDER[layer]`, so there is
 * exactly one ground slot (0) and one entity slot (1) per cell. A second entity
 * on a cell would need a third slot, which the kernel's "one combatant per cell"
 * invariant keeps unnecessary.
 */
export const LAYER_ORDER = { ground: 0, entity: 1 } as const;

export type LayerName = keyof typeof LAYER_ORDER;

export interface OrthogonalProjectionConfig {
  readonly originX: number;
  readonly originY: number;
  readonly tileSize: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The single coordinate transform and depth-sort formula of the view.
 *
 * `zIndexFor` is a member (not a free function) so the canvas cannot combine one
 * projection's `depthKey` with another projection's width.
 */
export interface Projection {
  readonly gridToScreen: (cell: Cell) => { readonly x: number; readonly y: number };
  readonly screenToGrid: (px: number, py: number) => Cell | null;
  readonly depthKey: (cell: Cell) => number;
  readonly zIndexFor: (cell: Cell, layer: LayerName) => number;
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

  const zIndexFor = (cell: Cell, layer: LayerName): number =>
    depthKey(cell) * 2 + LAYER_ORDER[layer];

  return { gridToScreen, screenToGrid, depthKey, zIndexFor };
}
