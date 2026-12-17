import { describe, it, expect } from 'vitest';
import * as Harness from './combat-harness';
import type { CombatState } from '../src/combat';

describe('Combat movement — spendMpToMoveInCombat (spec scenarios)', () => {
  // Helper to build a basic combat state
  function buildState(
    overrides: Partial<
      Harness.FixtureMap & {
        player: Record<string, unknown>;
        enemies: Record<string, unknown>[];
      } & { map?: Harness.FixtureMap }
    > = {}
  ): CombatState {
    const input = {
      map: { width: 5, height: 5, blocked: [] },
      player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 3 },
      enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 1 }],
      ...overrides,
    };
    const result = Harness.runAction(null, { op: 'start' }, input);
    if (!result.ok) throw new Error(`startCombat failed: ${result.error}`);
    return result.value;
  }

  describe('Valid move spends MP', () => {
    it('moves active combatant along path and deducts MP from Combatant.currentMp', () => {
      let state = buildState();
      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      );

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      state = result.value;
      const projection = Harness.projectState({ ok: true, value: state });

      // Player moved from (1,1) to (3,1)
      expect(projection.activeId).toBe('player');
      expect(projection.combatants).toBeDefined();
      const player = projection.combatants!.find((c) => c.id === 'player');
      expect(player).toBeDefined();
      expect(player!.currentMp).toBe(1); // 3 - 2 steps = 1
      expect(player!.characterCurrentMp).toBe(3); // Character sheet unchanged

      // Board position updated
      const boardOccupants = projection.boardOccupants;
      const playerOnBoard = boardOccupants!.find((o) => o.id === 'player');
      expect(playerOnBoard!.cell).toEqual({ x: 3, y: 1 });
    });
  });

  describe('Insufficient MP rejected', () => {
    it('rejects when path length exceeds currentMp', () => {
      let state = buildState();

      // Override combatant MP to 1 after startCombat using prelude
      state = Harness.applyPrelude(state, [{ op: 'override', id: 'player', currentMp: 1 }]);

      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      );

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('insufficient-mp');

      // State unchanged - verify by running another action
      const projection = Harness.projectState({ ok: true, value: state });
      const player = projection.combatants!.find((c) => c.id === 'player');
      expect(player!.currentMp).toBe(1);
    });
  });

  describe('Non-contiguous path rejected', () => {
    it('rejects when path skips cells (non-adjacent steps)', () => {
      const state = buildState();
      const result = Harness.runAction(state, { op: 'move', path: [{ x: 3, y: 1 }] }, {}); // skipping (2,1)

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('invalid-path');
    });
  });

  describe('Path through blocked cell rejected', () => {
    it('rejects when path step is on blocked cell', () => {
      const state = buildState({
        map: { width: 5, height: 5, blocked: [2 + 1 * 5] }, // (2,1) blocked
      });
      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      );

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('invalid-path');
    });
  });

  describe('Path through occupied intermediate cell rejected', () => {
    it('rejects when intermediate cell occupied by another combatant', () => {
      const state = buildState({
        enemies: [
          { id: 'enemy-a', cell: { x: 2, y: 1 }, currentHp: 8, currentMp: 1 }, // enemy at (2,1) blocks path
        ],
      });
      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      );

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('invalid-path');
    });
  });

  describe('Final cell occupied → target-occupied', () => {
    it('rejects with target-occupied when final cell occupied by another combatant', () => {
      const state = buildState({
        enemies: [
          { id: 'enemy-a', cell: { x: 3, y: 1 }, currentHp: 8, currentMp: 1 }, // enemy at target (3,1)
        ],
      });
      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      );

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('target-occupied');
    });
  });

  describe('Out-of-bounds step rejected', () => {
    it('rejects when path step is out of bounds', () => {
      const state = buildState({
        map: { width: 3, height: 3, blocked: [] },
        enemies: [{ id: 'enemy-a', cell: { x: 2, y: 1 }, currentHp: 8, currentMp: 1 }], // enemy within bounds
      });
      const result = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 2, y: 1 },
            { x: 3, y: 1 },
          ],
        },
        {}
      ); // x=3 out of bounds for width=3

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('invalid-path');
    });
  });

  describe('Invalid combat state rejected', () => {
    it('rejects when activeIndex is out of range', () => {
      const state = buildState();
      const invalidState = { ...state, activeIndex: 99 } as CombatState;
      const result = Harness.runAction(invalidState, { op: 'move', path: [{ x: 2, y: 1 }] }, {});

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('invalid-combat-state');
    });
  });

  describe('Not active combatant turn rejected', () => {
    it('rejects with not-active-combatant-turn when combatantId is not the active combatant', () => {
      const state = buildState();
      // Try to move 'enemy-a' when 'player' is active
      const result = Harness.runAction(
        state,
        { op: 'move', path: [{ x: 3, y: 1 }], combatantId: 'enemy-a' },
        {}
      );

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe('not-active-combatant-turn');
    });

    it('allows move when combatantId matches the active combatant (explicit)', () => {
      const state = buildState();
      // Explicitly pass the active combatant's id
      const result = Harness.runAction(
        state,
        { op: 'move', path: [{ x: 2, y: 1 }], combatantId: 'player' },
        {}
      );

      expect(result.ok).toBe(true);
    });
  });

  describe('Purity: new combatants array reference, input unchanged', () => {
    it('returns new combatants array; input state combatant MP and position unchanged', () => {
      const state = buildState();
      const originalCombatants = state.combatants;
      const originalMp = state.combatants[0]?.currentMp;
      const boardBefore = state.board;

      const result = Harness.runAction(state, { op: 'move', path: [{ x: 2, y: 1 }] }, {});

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // New combatants array reference
      expect(result.value.combatants).not.toBe(originalCombatants);

      // Input state unchanged
      expect(state.combatants[0]?.currentMp).toBe(originalMp);
      expect(state.board).toBe(boardBefore);
    });
  });

  describe('Character.currentMp not modified by combat movement', () => {
    it('Combatant.currentMp changes but Character.currentMp stays the same', () => {
      let state = buildState();
      const originalCharMp = state.combatants[0]?.character.currentMp;

      const result = Harness.runAction(state, { op: 'move', path: [{ x: 2, y: 1 }] }, {});

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      state = result.value;
      const projection = Harness.projectState({ ok: true, value: state });
      const player = projection.combatants!.find((c) => c.id === 'player');

      expect(player!.currentMp).toBe(originalCharMp! - 1);
      expect(player!.characterCurrentMp).toBe(originalCharMp);
    });
  });

  describe('MP sync on startCombat', () => {
    it('player currentMp overridden to 3, enemy currentMp synced from character sheet', () => {
      const state = buildState({
        player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 1 },
        enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 2 }],
      });
      const projection = Harness.projectState({ ok: true, value: state });

      const player = projection.combatants!.find((c) => c.id === 'player');
      const enemy = projection.combatants!.find((c) => c.id === 'enemy-a');

      expect(player!.currentMp).toBe(3); // overridden to BASE_MP
      expect(player!.characterCurrentMp).toBe(1); // character sheet unchanged
      expect(enemy!.currentMp).toBe(2); // synced from character sheet
      expect(enemy!.characterCurrentMp).toBe(2);
    });
  });

  describe('MP sync on endTurn', () => {
    it('outgoing combatant MP synced back to character sheet', () => {
      let state = buildState({
        player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 3 },
        enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 1 }],
      });

      // Player spends 2 MP moving away from enemy
      const moveResult = Harness.runAction(
        state,
        {
          op: 'move',
          path: [
            { x: 0, y: 1 },
            { x: 0, y: 0 },
          ],
        },
        {}
      );
      expect(moveResult.ok).toBe(true);
      if (!moveResult.ok) return;
      state = moveResult.value;

      // End turn — player MP (1) should sync back to character
      const endResult = Harness.runAction(state, { op: 'endTurn' }, {});
      expect(endResult.ok).toBe(true);
      if (!endResult.ok) return;
      state = endResult.value;

      const projection = Harness.projectState({ ok: true, value: state });
      const player = projection.combatants!.find((c) => c.id === 'player');

      // Enemy is now active with 3 MP
      expect(projection.activeId).toBe('enemy-a');
      expect(projection.activeMp).toBe(3);

      // Player's character.currentMp should now be 1 (the remaining MP)
      expect(player!.characterCurrentMp).toBe(1);
    });
  });
});

describe('Integration: startCombat → spendMpToMoveInCombat → endCombat loop', () => {
  function buildState(
    overrides: Partial<
      Harness.FixtureMap & {
        player: Record<string, unknown>;
        enemies: Record<string, unknown>[];
      } & { map?: Harness.FixtureMap }
    > = {}
  ) {
    const input = {
      map: { width: 5, height: 5, blocked: [] },
      player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 3 },
      enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 1 }],
      ...overrides,
    };
    const result = Harness.runAction(null, { op: 'start' }, input);
    if (!result.ok) throw new Error(`startCombat failed: ${result.error}`);
    return result.value;
  }

  describe('player-win: MP synced, XP awarded', () => {
    it('completes full loop and awards XP', () => {
      let state = buildState({
        player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 3 },
        enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 1 }],
      });

      // Player moves (spends 1 MP)
      const moveResult = Harness.runAction(
        state,
        {
          op: 'move',
          path: [{ x: 2, y: 1 }],
        },
        {}
      );
      expect(moveResult.ok).toBe(true);
      if (!moveResult.ok) return;
      state = moveResult.value;

      // Enemy defeated - override HP to 0 to simulate victory
      state = Harness.applyPrelude(state, [{ op: 'override', id: 'enemy-a', currentHp: 0 }]);

      // End combat with player-win
      const endResult = Harness.runAction(
        state,
        { op: 'endCombat', outcome: 'player-win', xp: 50 },
        {}
      );
      expect(endResult.ok).toBe(true);
      if (!endResult.ok) return;

      // Verify MP synced back to character sheets
      expect(endResult.value.playerCharacter.currentMp).toBe(2); // player had 2 MP remaining
      expect(
        endResult.value.combatants.find((c: { readonly id: string }) => c.id === 'player')!
          .character.currentMp
      ).toBe(2);
      expect(
        endResult.value.combatants.find((c: { readonly id: string }) => c.id === 'enemy-a')!
          .character.currentMp
      ).toBe(1);

      // Verify XP awarded
      expect(endResult.value.playerCharacter.experience).toBe(50);

      // Verify event
      expect(endResult.value.event).toEqual({ type: 'combat-end', outcome: 'player-win' });
    });
  });

  describe('player-loss: MP synced, no XP', () => {
    it('completes full loop without XP award', () => {
      let state = buildState({
        player: { id: 'player', cell: { x: 1, y: 1 }, currentHp: 10, currentMp: 3 },
        enemies: [{ id: 'enemy-a', cell: { x: 4, y: 1 }, currentHp: 8, currentMp: 1 }],
      });

      // Player moves (spends 1 MP)
      const moveResult = Harness.runAction(
        state,
        {
          op: 'move',
          path: [{ x: 2, y: 1 }],
        },
        {}
      );
      expect(moveResult.ok).toBe(true);
      if (!moveResult.ok) return;
      state = moveResult.value;

      // Player defeated - override HP to 0
      state = Harness.applyPrelude(state, [{ op: 'override', id: 'player', currentHp: 0 }]);

      // End combat with player-loss
      const endResult = Harness.runAction(
        state,
        { op: 'endCombat', outcome: 'player-loss', xp: 50 },
        {}
      );
      expect(endResult.ok).toBe(true);
      if (!endResult.ok) return;

      // Verify MP synced back to character sheets
      expect(endResult.value.playerCharacter.currentMp).toBe(2);
      expect(
        endResult.value.combatants.find((c: { readonly id: string }) => c.id === 'player')!
          .character.currentMp
      ).toBe(2);
      expect(
        endResult.value.combatants.find((c: { readonly id: string }) => c.id === 'enemy-a')!
          .character.currentMp
      ).toBe(1);

      // Verify NO XP awarded (experience stays at 0)
      expect(endResult.value.playerCharacter.experience).toBe(0);

      // Verify event
      expect(endResult.value.event).toEqual({ type: 'combat-end', outcome: 'player-loss' });
    });
  });
});
