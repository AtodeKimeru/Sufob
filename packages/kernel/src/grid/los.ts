import type { Cell } from './cell';
import { cellInBounds, cellIndex } from './cell';
import type { MapRules } from '../map/types';

export type CornerPolicy = 'strict' | 'lenient';

export type LoSResult =
  { ok: true; visible: boolean; trace?: Cell[] } | { ok: false; visible: false; error: string };

function isCellBlocked(cell: Cell, rules: MapRules): boolean {
  if (!cellInBounds(cell, rules)) {
    return true;
  }
  return rules.blocksLoS[cellIndex(cell, rules)] === 1;
}

/**
 * Supercover line of sight calculation between two cells (ADR-002 §2.6 D6).
 *
 * Traverses cells from `from` to `to` using integer arithmetic.
 * Returns whether `to` is visible from `from`, along with an optional cell trace.
 */
export function hasLineOfSight(
  from: Cell,
  to: Cell,
  rules: MapRules,
  cornerPolicy: CornerPolicy = 'strict',
  includeTrace: boolean = true
): LoSResult {
  if (!cellInBounds(from, rules) || !cellInBounds(to, rules)) {
    return { ok: false, visible: false, error: 'out-of-bounds' };
  }

  if (from.x === to.x && from.y === to.y) {
    return {
      ok: true,
      visible: true,
      ...(includeTrace ? { trace: [{ x: from.x, y: from.y }] } : {}),
    };
  }

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const nx = Math.abs(dx);
  const ny = Math.abs(dy);
  const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;

  let x = from.x;
  let y = from.y;
  let ix = 0;
  let iy = 0;

  const trace: Cell[] = [{ x, y }];

  while (ix < nx || iy < ny) {
    const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;

    if (decision === 0) {
      // Corner case: ray crosses exactly through a grid corner.
      const cellA: Cell = { x: x + sx, y };
      const cellB: Cell = { x, y: y + sy };

      const blockedA = isCellBlocked(cellA, rules);
      const blockedB = isCellBlocked(cellB, rules);

      const passes = cornerPolicy === 'strict' ? !blockedA && !blockedB : !blockedA || !blockedB;

      if (!passes) {
        return {
          ok: true,
          visible: false,
          ...(includeTrace ? { trace } : {}),
        };
      }

      x += sx;
      y += sy;
      ix += 1;
      iy += 1;
    } else if (decision < 0) {
      x += sx;
      ix += 1;
    } else {
      y += sy;
      iy += 1;
    }

    const currentCell: Cell = { x, y };
    if (includeTrace) {
      trace.push(currentCell);
    }

    if (!cellInBounds(currentCell, rules)) {
      return {
        ok: true,
        visible: false,
        ...(includeTrace ? { trace } : {}),
      };
    }

    const isTarget = x === to.x && y === to.y;
    if (isTarget) {
      return {
        ok: true,
        visible: true,
        ...(includeTrace ? { trace } : {}),
      };
    }

    if (rules.blocksLoS[cellIndex(currentCell, rules)] === 1) {
      return {
        ok: true,
        visible: false,
        ...(includeTrace ? { trace } : {}),
      };
    }
  }

  return {
    ok: true,
    visible: true,
    ...(includeTrace ? { trace } : {}),
  };
}

/**
 * Returns the trace of cells along the line of sight from `from` to `to`.
 *
 * Returns the cells visited along the ray up to the obstruction (or the full
 * trace if clear), and `[]` if either endpoint is out-of-bounds (`!result.ok`).
 */
export function hasLoSTrace(
  from: Cell,
  to: Cell,
  rules: MapRules,
  cornerPolicy: CornerPolicy = 'strict'
): Cell[] {
  const result = hasLineOfSight(from, to, rules, cornerPolicy, true);
  if (!result.ok || !result.trace) {
    return [];
  }
  return result.trace;
}
