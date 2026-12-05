/**
 * Fixture-driven tests for A* pathfinding and Dijkstra reachable set.
 * These fixtures encode the requirements from ADR-002 §2.5 D5.
 *
 * Run: `pnpm test -- grid` to verify implementation against fixtures.
 */

export const astarFixtures = {
  // ========== Clear paths ==========
  clearPathStraight: {
    id: 'astar-clear-path-straight',
    description: 'Valid path on a clear grid: start (0,0) to goal (3,0), straight east',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    goal: { x: 3, y: 0 },
    expectOk: true,
    expectPath: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ],
    expectCost: 3,
  },

  clearPathZigzag: {
    id: 'astar-clear-path-zigzag',
    description: 'Valid path that navigates around open space with deterministic ordering',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    goal: { x: 2, y: 2 },
    expectOk: true,
    expectCost: 4, // 4 steps minimum for Manhattan distance
    expectPathLength: 5,
  },

  oneCellPath: {
    id: 'astar-one-cell-path',
    description: 'Start equals goal: returns cost 0 path before blocked/occupancy checks',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 2, y: 2 },
    goal: { x: 2, y: 2 },
    expectOk: true,
    expectPath: [{ x: 2, y: 2 }],
    expectCost: 0,
  },

  // ========== Blocked/Obstacles ==========
  blockedByWall: {
    id: 'astar-blocked-by-wall',
    description: 'Direct path blocked by single obstacle; must navigate around',
    map: {
      width: 5,
      height: 5,
      collision: (() => {
        const c = new Uint8Array(25);
        c[7] = 1; // block (2, 1)
        return c;
      })(),
      occupancy: [],
    },
    start: { x: 0, y: 1 },
    goal: { x: 4, y: 1 },
    expectOk: true,
    expectCost: 6, // must go around via row 0
  },

  goalUnreachableSurrounded: {
    id: 'astar-goal-unreachable-surrounded',
    description: 'Goal is unreachable: blocked by collision at goal cell',
    map: {
      width: 5,
      height: 5,
      collision: (() => {
        const c = new Uint8Array(25);
        c[12] = 1; // block (2, 2)
        return c;
      })(),
      occupancy: [],
    },
    start: { x: 0, y: 0 },
    goal: { x: 2, y: 2 },
    expectOk: false,
    expectError: 'unreachable',
  },

  // ========== Bounds checks ==========
  startOutOfBounds: {
    id: 'astar-start-out-of-bounds',
    description: 'Start cell is outside map bounds',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: -1, y: 0 },
    goal: { x: 2, y: 2 },
    expectOk: false,
    expectError: 'start cell is out of bounds',
  },

  goalOutOfBounds: {
    id: 'astar-goal-out-of-bounds',
    description: 'Goal cell is outside map bounds',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    goal: { x: 5, y: 2 },
    expectOk: false,
    expectError: 'goal cell is out of bounds',
  },

  goalAtUpperBound: {
    id: 'astar-goal-at-max-bound',
    description: 'Goal at maximum valid bounds (width-1, height-1)',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    goal: { x: 4, y: 4 },
    expectOk: true,
    expectCost: 8, // Manhattan distance
    expectPathLength: 9,
  },

  // ========== Occupancy ==========
  startOccupiedAllowed: {
    id: 'astar-start-occupied-allowed',
    description: 'Start cell is occupied (by the mover); allowed and path includes start',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [0] },
    start: { x: 0, y: 0 },
    goal: { x: 2, y: 0 },
    expectOk: true,
    expectPath: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ],
    expectCost: 2,
  },

  goalOccupiedByOther: {
    id: 'astar-goal-occupied-by-other',
    description: 'Goal cell is occupied by another combatant',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [12] },
    start: { x: 0, y: 0 },
    goal: { x: 2, y: 2 },
    expectOk: false,
    expectError: 'unreachable',
  },

  pathBlockedByOccupancy: {
    id: 'astar-path-blocked-by-occupancy',
    description: 'Path requires going through occupied cell',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [1] },
    start: { x: 0, y: 0 },
    goal: { x: 4, y: 0 },
    expectOk: true,
    expectCost: 8, // must navigate around (1,0)
  },

  // ========== Determinism & ordering ==========
  deterministicOrdering: {
    id: 'astar-deterministic-ordering',
    description: 'Multiple equal-cost paths: (cost, y, x) ordering makes result deterministic',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    goal: { x: 2, y: 2 },
    note: 'Four equal-cost paths exist. Deterministic (cost, y, x) ordering ensures same path wins every run.',
    expectOk: true,
    expectCost: 4,
  },

  // ========== Edge cases ==========
  largeMapPath: {
    id: 'astar-large-map',
    description: '10×10 map, path from (0,0) to (9,9)',
    map: {
      width: 10,
      height: 10,
      collision: (() => {
        const c = new Uint8Array(100);
        c[22] = 1; // block (2, 2)
        return c;
      })(),
      occupancy: [],
    },
    start: { x: 0, y: 0 },
    goal: { x: 9, y: 9 },
    expectOk: true,
    expectCost: 18, // Manhattan distance
  },
};

export const reachableFixtures = {
  // ========== Basic reachability ==========
  includesStart: {
    id: 'reachable-includes-start',
    description: 'Start cell is included at cost 0',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: 10,
    expectOk: true,
    expectIncludesStart: true,
    expectFirstCost: 0,
  },

  budget1: {
    id: 'reachable-budget-1',
    description: 'Budget of 1 reaches only neighbors of start',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 2, y: 2 },
    budget: 1,
    expectOk: true,
    expectCount: 5, // start + 4 neighbors (N, E, S, W)
    expectMaxCost: 1,
  },

  budget2: {
    id: 'reachable-budget-2',
    description: 'Budget of 2 reaches neighbors and their neighbors',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 2, y: 2 },
    budget: 2,
    expectOk: true,
    expectMaxCost: 2,
  },

  sortedByOrdering: {
    id: 'reachable-sorted-by-cost-y-x',
    description: 'Result cells sorted by (cost, y, x) ascending',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: 5,
    expectOk: true,
    expectSortedBy: '(cost, y, x)',
  },

  // ========== Validation ==========
  rejectNegativeBudget: {
    id: 'reachable-reject-negative-budget',
    description: 'Negative budget is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: -1,
    expectOk: false,
    expectError: 'budget must be positive',
  },

  rejectZeroBudget: {
    id: 'reachable-reject-zero-budget',
    description: 'Zero budget is rejected (must be positive)',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: 0,
    expectOk: false,
    expectError: 'budget must be positive',
  },

  rejectNonIntegerBudget: {
    id: 'reachable-reject-non-integer-budget',
    description: 'Non-integer budget is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: 3.5,
    expectOk: false,
    expectError: 'budget must be an integer',
  },

  rejectUnsafeBudget: {
    id: 'reachable-reject-unsafe-integer-budget',
    description: 'Unsafe integer budget (> MAX_SAFE_INTEGER) is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: Number.MAX_SAFE_INTEGER + 1,
    expectOk: false,
    expectError: 'budget must be a safe integer',
  },

  rejectInfiniteBudget: {
    id: 'reachable-reject-infinite-budget',
    description: 'Infinite budget is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: Infinity,
    expectOk: false,
    expectError: 'budget must be finite',
  },

  rejectNaNBudget: {
    id: 'reachable-reject-nan-budget',
    description: 'NaN budget is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: NaN,
    expectOk: false,
    expectError: 'budget must be an integer',
  },

  rejectStartOutOfBounds: {
    id: 'reachable-start-out-of-bounds',
    description: 'Start cell outside bounds is rejected',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: -1, y: 0 },
    budget: 10,
    expectOk: false,
    expectError: 'start cell is out of bounds',
  },

  // ========== Occupancy ==========
  startOccupiedAllowed: {
    id: 'reachable-start-occupied-allowed',
    description: 'Start cell can be occupied; is included in result',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [0] },
    start: { x: 0, y: 0 },
    budget: 5,
    expectOk: true,
    expectIncludesStart: true,
  },

  excludesOtherOccupancy: {
    id: 'reachable-excludes-other-occupancy',
    description: 'Cells occupied by other combatants are excluded',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [1] },
    start: { x: 0, y: 0 },
    budget: 5,
    expectOk: true,
    expectExcludesCell: { x: 1, y: 0 },
  },

  // ========== Collision ==========
  excludesCollision: {
    id: 'reachable-excludes-collision',
    description: 'Cells with collision=1 are excluded from reachable set',
    map: {
      width: 5,
      height: 5,
      collision: (() => {
        const c = new Uint8Array(25);
        c[1] = 1; // block (1, 0)
        return c;
      })(),
      occupancy: [],
    },
    start: { x: 0, y: 0 },
    budget: 5,
    expectOk: true,
    expectExcludesCell: { x: 1, y: 0 },
  },

  // ========== Determinism ==========
  deterministicResults: {
    id: 'reachable-deterministic-results',
    description: 'Running twice with same input produces identical output',
    map: { width: 5, height: 5, collision: new Uint8Array(25), occupancy: [] },
    start: { x: 0, y: 0 },
    budget: 5,
    note: 'Verify by running implementation twice and comparing cell arrays element-by-element',
    expectOk: true,
  },
};
