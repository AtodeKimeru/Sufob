import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// Fixture types
interface ComputeMovementRangeCase {
  id: string;
  scenario: string;
  given: {
    startCell: { x: number; y: number };
    mpBudget: number;
    gridWidth: number;
    gridHeight: number;
    collision: { x: number; y: number }[];
    occupancy: { x: number; y: number }[];
  };
  expect: {
    ok: boolean;
    value?: {
      startCell: { x: number; y: number };
      mpBudget: number;
      reachableCells: Array<{ x: number; y: number; cost: number }>;
      totalReachable?: number;
    };
    error?: string;
  };
}

interface SpendMpToMoveCase {
  id: string;
  scenario: string;
  given: {
    character: {
      id: string;
      currentMp: number;
      maxMp: number;
      level: number;
    };
    startCell: { x: number; y: number };
    targetCell: { x: number; y: number };
    mpBudget: number;
    gridWidth: number;
    gridHeight: number;
    collision: { x: number; y: number }[];
    occupancy: { x: number; y: number }[];
  };
  expect: {
    ok: boolean;
    value?: {
      character: {
        id: string;
        currentMp: number;
        maxMp: number;
        level: number;
      };
      position: { x: number; y: number };
      mpSpent: number;
      remainingMp: number;
      path: Array<{ x: number; y: number }>;
    };
    error?: string;
    checkImmutability?: {
      originalCharacter: {
        id: string;
        currentMp: number;
        maxMp: number;
        level: number;
      };
    };
  };
}

// Load fixtures
let rangeFixtures: ComputeMovementRangeCase[] = [];
let spendMpFixtures: SpendMpToMoveCase[] = [];

beforeAll(async () => {
  try {
    const rangeFixturePath = path.resolve(
      __dirname,
      '../fixtures/movement/range.json'
    );
    const rangeData = fs.readFileSync(rangeFixturePath, 'utf-8');
    rangeFixtures = JSON.parse(rangeData).cases || [];
  } catch (e) {
    console.error('Failed to load range.json fixture:', e);
  }

  try {
    const spendMpFixturePath = path.resolve(
      __dirname,
      '../fixtures/movement/spend-mp.json'
    );
    const spendMpData = fs.readFileSync(spendMpFixturePath, 'utf-8');
    spendMpFixtures = JSON.parse(spendMpData).cases || [];
  } catch (e) {
    console.error('Failed to load spend-mp.json fixture:', e);
  }
});

describe('Movement Operations', () => {
  describe('computeMovementRange', () => {
    rangeFixtures.forEach((testCase) => {
      it(`${testCase.id}: ${testCase.scenario}`, async () => {
        // TODO: Import computeMovementRange from kernel
        // const result = computeMovementRange(
        //   testCase.given.startCell,
        //   testCase.given.mpBudget,
        //   {
        //     bounds: { width: testCase.given.gridWidth, height: testCase.given.gridHeight },
        //     collision: testCase.given.collision,
        //     occupancy: testCase.given.occupancy,
        //   }
        // );

        // expect(result.ok).toBe(testCase.expect.ok);
        // if (testCase.expect.ok) {
        //   expect(result.value).toEqual(testCase.expect.value);
        // } else {
        //   expect(result.error).toBe(testCase.expect.error);
        // }

        // Placeholder: fail until implementation
        expect(true).toBe(false);
      });
    });
  });

  describe('spendMpToMove', () => {
    spendMpFixtures.forEach((testCase) => {
      it(`${testCase.id}: ${testCase.scenario}`, async () => {
        // TODO: Import spendMpToMove from kernel
        // const originalCharacter = JSON.parse(JSON.stringify(testCase.given.character));
        // const result = spendMpToMove(
        //   testCase.given.character,
        //   testCase.given.startCell,
        //   testCase.given.targetCell,
        //   testCase.given.mpBudget,
        //   {
        //     bounds: { width: testCase.given.gridWidth, height: testCase.given.gridHeight },
        //     collision: testCase.given.collision,
        //     occupancy: testCase.given.occupancy,
        //   }
        // );

        // expect(result.ok).toBe(testCase.expect.ok);
        // if (testCase.expect.ok) {
        //   expect(result.value).toEqual(testCase.expect.value);
        //   if (testCase.expect.checkImmutability) {
        //     expect(testCase.given.character).toEqual(testCase.expect.checkImmutability.originalCharacter);
        //   }
        // } else {
        //   expect(result.error).toBe(testCase.expect.error);
        // }

        // Placeholder: fail until implementation
        expect(true).toBe(false);
      });
    });
  });
});
