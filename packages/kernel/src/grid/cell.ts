/**
 * Grid primitives for the square orthogonal combat grid.
 *
 * All geometry is integer-only. Cells are addressed by `(x, y)` coordinates
 * and storage is row-major: `i = y * width + x`. Bounds are `0 <= x < width`
 * and `0 <= y < height`, with positive safe integers ≤ 256.
 */

export type Cell = { x: number; y: number };

export type GridBounds = { width: number; height: number };

/**
 * Exact integer bounds check: `0 <= x < width && 0 <= y < height`.
 * Returns false for non-integer coordinates and for any out-of-bounds cell.
 */
export function isInBounds(bounds: GridBounds, cell: Cell): boolean {
  return (
    Number.isInteger(cell.x) &&
    Number.isInteger(cell.y) &&
    cell.x >= 0 &&
    cell.x < bounds.width &&
    cell.y >= 0 &&
    cell.y < bounds.height
  );
}

/**
 * Row-major cell index `y * width + x` for in-bounds cells, `undefined`
 * otherwise.
 */
export function cellIndex(bounds: GridBounds, cell: Cell): number | undefined {
  if (!isInBounds(bounds, cell)) {
    return undefined;
  }
  return cell.y * bounds.width + cell.x;
}
