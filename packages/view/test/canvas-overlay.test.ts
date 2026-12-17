import type { Cell } from '@sufob/kernel';
import { describe, expect, it } from 'vitest';
import { buildCanvasSnapshot } from '../src/canvas/snapshot';
import { createFightSetup } from '../src/game/fight-setup';

const REACHABLE: readonly Cell[] = [
  { x: 1, y: 2 },
  { x: 1, y: 1 },
  { x: 2, y: 1 },
];

const PREVIEW: readonly Cell[] = [
  { x: 2, y: 2 },
  { x: 3, y: 2 },
];

function fightState() {
  const setup = createFightSetup();
  if (!setup.ok) {
    throw new Error(`fight setup failed: ${setup.error}`);
  }
  return setup.value.state;
}

describe('buildCanvasSnapshot overlays', () => {
  it('includes reachableCells and previewPath when provided', () => {
    const state = fightState();

    const snapshot = buildCanvasSnapshot(state, REACHABLE, PREVIEW);

    expect(snapshot.reachableCells).toEqual(REACHABLE);
    expect(snapshot.previewPath).toEqual(PREVIEW);
    expect(snapshot.reachableCells).toHaveLength(3);
    expect(snapshot.previewPath).toHaveLength(2);
  });

  it('defaults both overlays to empty arrays when omitted', () => {
    const snapshot = buildCanvasSnapshot(fightState());

    expect(snapshot.reachableCells).toEqual([]);
    expect(snapshot.previewPath).toEqual([]);
  });

  it('keeps the state projection independent of the overlay data', () => {
    const state = fightState();

    const plain = buildCanvasSnapshot(state);
    const withOverlays = buildCanvasSnapshot(state, REACHABLE, PREVIEW);

    expect(withOverlays.mapId).toBe(plain.mapId);
    expect(withOverlays.width).toBe(plain.width);
    expect(withOverlays.height).toBe(plain.height);
    expect(withOverlays.combatants).toEqual(plain.combatants);
  });

  it('does not mutate the state or the overlay arrays', () => {
    const state = fightState();
    const before = structuredClone(state);
    const reachableBefore = structuredClone(REACHABLE);
    const previewBefore = structuredClone(PREVIEW);

    buildCanvasSnapshot(state, REACHABLE, PREVIEW);

    expect(state).toEqual(before);
    expect(REACHABLE).toEqual(reachableBefore);
    expect(PREVIEW).toEqual(previewBefore);
  });
});
