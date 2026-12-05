/**
 * Cell type and GridBounds — ADR-002 §2.1 D1
 *
 * Grid coordinates are integer `(x, y)` with origin at top-left.
 * - x increases east (right)
 * - y increases south (down)
 * - Bounds: 0 <= x < width, 0 <= y < height
 * - Storage index: i = y * width + x (row-major)
 * - Neighbours: N, E, S, W in that order
 * - Maximum size: 256 × 256 (65,536 cells)
 */

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface GridBounds {
  readonly width: number;
  readonly height: number;
}

/**
 * Test if a cell is within the grid bounds.
 * Cell is valid if both coordinates are integers and 0 <= x < width and
 * 0 <= y < height. Non-integer coordinates are never in bounds.
 */
export function cellInBounds(cell: Cell, bounds: GridBounds): boolean {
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
 * Convert cell coordinates to row-major linear index.
 * Index i = y * width + x.
 * Does not validate bounds; caller must check cellInBounds first if needed.
 */
export function cellIndex(cell: Cell, bounds: GridBounds): number {
  return cell.y * bounds.width + cell.x;
}

/**
 * Get orthogonal neighbours in order: N, E, S, W.
 * Returns all four neighbours regardless of bounds; caller must filter.
 */
export function neighbors(cell: Cell): Cell[] {
  return [
    { x: cell.x, y: cell.y - 1 }, // N
    { x: cell.x + 1, y: cell.y }, // E
    { x: cell.x, y: cell.y + 1 }, // S
    { x: cell.x - 1, y: cell.y }, // W
  ];
}
