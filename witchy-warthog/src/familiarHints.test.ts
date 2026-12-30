import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { adviseTurn } from './ai/advice';
import { listLegalActions, playAiStep } from './ai/aiPlayer';
import { buildDailyGameState, buildSoloGameState, type GameState } from './contexts/GameStateContext';
import { HINTS_UNTIL, hintFor, isHintGame, needsHints } from './familiarHints';
import { isPickingStart } from './spellEffects';
import { emptyStats } from './profile/stats';
import { withSeed } from './random';

const soloGame = () => withSeed('hints', () => buildSoloGameState('The Emerald Enclave', [{ name: 'Rival', difficulty: 'medium' }]));

describe('hints from a familiar', () => {
  it('are only for games against AI players, outside the daily challenge', () => {
    const solo = soloGame();
    expect(isHintGame(solo, null)).toBe(true);
    expect(isHintGame(solo, 'ABCDEF')).toBe(false);
    expect(isHintGame(buildDailyGameState('2026-12-30', 'me'), null)).toBe(false);
    expect(isHintGame({ ...solo, isFirstGame: true }, null)).toBe(false);
  });

  it('end at Bristleback Mage', () => {
    const stats = (played: number) => ({ ...emptyStats(), solo: { ...emptyStats().solo, played } });
    expect(HINTS_UNTIL.renown).toBe(300);
    expect(needsHints(null)).toBe(true);
    // 10 Renown a game, and 50 for the badges of the first and tenth.
    expect(needsHints(stats(24))).toBe(true);
    expect(needsHints(stats(25))).toBe(false);
  });

  it('put every move into whole sentences, for the whole game', () => {
    withSeed('hints', () => {
      let state: GameState = soloGame();
      const kinds = new Set<string>();
      for (let turn = 0; turn < 400 && !state.gameEnded; turn += 1) {
        if (state.currentPlayerIndex === 0 && !state.duel && !isPickingStart(state)) {
          listLegalActions(state).forEach(move => {
            const { nudge, answer, answerLights } = hintFor(state, { move, after: state }, 'fox');
            kinds.add(move.action);
            [nudge, answer].forEach(text => {
              expect(text, JSON.stringify(move)).toMatch(/[.!]$/);
              expect(text, JSON.stringify(move)).not.toMatch(/undefined|null|NaN| {2}|Take \.| ,/);
            });
            expect(answerLights.length).toBeGreaterThan(0);
          });
        }
        // The AI plays both seats.
        state = playAiStep({ ...state, players: state.players.map(player => ({ ...player, aiDifficulty: 'medium' })) });
      }
      expect(kinds.size).toBeGreaterThanOrEqual(6);
    });
  }, 60000);

  it('do not depend on cards nobody can see', () => {
    const state = { ...soloGame(), prompts: [] };
    const flipped = {
      ...state, wizardDeck: [...state.wizardDeck].reverse(), spellDeck: [...state.spellDeck].reverse(), towerDeck: [...state.towerDeck].reverse(),
      familiarDeck: [...state.familiarDeck].reverse(), dungeonDeck: [...state.dungeonDeck].reverse(), resourceDeck: [...state.resourceDeck].reverse(),
    };
    expect(adviseTurn(flipped)!.move).toEqual(adviseTurn(state)!.move);
  });
});
