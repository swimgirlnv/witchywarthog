import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

// Card schools and costs are rolled when the card lists load, so the seed has to be in place before the imports.
const seeded = vi.hoisted(() => {
  const realRandom = Math.random;
  let seed = 1;
  const reseed = (value: number) => { seed = value; };
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { reseed, restore: () => { Math.random = realRandom; } };
});

import { buildInitialGameState, buildSoloGameState, type GameState } from '../contexts/GameStateContext';
import { calculateFinalScores } from '../scoring';
import { chooseAiAction, playAiTurn } from './aiPlayer';
import { AI_DIFFICULTIES, type AiDifficulty } from './difficulty';

const aiGame = (levels: AiDifficulty[]) =>
  buildInitialGameState(levels.map((level, index) => ({ uid: `ai${index}`, name: level, aiDifficulty: level })));

const playToEnd = (start: GameState) => {
  let state = start;
  for (let turn = 0; turn < 2000 && !state.gameEnded; turn += 1) {
    const next = playAiTurn(state);
    expect(next.currentPlayerIndex).toBe((state.currentPlayerIndex + 1) % state.players.length);
    next.players.forEach(player => {
      Object.values(player.resources).forEach(amount => expect(amount).toBeGreaterThanOrEqual(0));
    });
    state = next;
  }
  return state;
};

beforeEach(() => seeded.reseed(7));
afterAll(() => seeded.restore());

describe('solo game setup', () => {
  it('seats one human and the chosen AI players', () => {
    const opponents = AI_DIFFICULTIES.map(difficulty => ({ name: difficulty, difficulty }));
    const state = buildSoloGameState('Me', opponents);
    expect(state.players).toHaveLength(5);
    expect(state.players.filter(player => !player.aiDifficulty).map(player => player.name)).toEqual(['Me']);
    opponents.forEach(({ name, difficulty }) => {
      expect(state.players.find(player => player.name === name)?.aiDifficulty).toBe(difficulty);
    });
  });
});

describe('AI turns', () => {
  it.each([2, 3, 4, 5, 6])('finishes a game with %i players', count => {
    const levels = Array.from({ length: count }, (_, index) => AI_DIFFICULTIES[index % 4]);
    expect(playToEnd(aiGame(levels)).gameEnded).toBe(true);
  });

  it('leaves a human turn alone', () => {
    const state = buildInitialGameState([{ uid: 'me', name: 'Me' }, { uid: 'ai', name: 'AI', aiDifficulty: 'expert' }]);
    expect(playAiTurn(state)).toBe(state);
  });

  it('lists each rival once in the latest moves', () => {
    let state = aiGame(['medium', 'medium', 'medium']);
    for (let turn = 0; turn < 7; turn += 1) state = playAiTurn(state);
    expect(state.aiMoves?.map(move => move.playerId)).toEqual(['ai2', 'ai0']);
  });

  it.each(['advanced', 'expert'] as const)('does not let %s peek at the order of face-down cards', difficulty => {
    let state = aiGame([difficulty, difficulty]);
    for (let turn = 0; turn < 20; turn += 1) {
      const reversed = {
        ...state,
        resourceDeck: [...state.resourceDeck].reverse(),
        towerDeck: [...state.towerDeck].reverse(),
        wizardDeck: [...state.wizardDeck].reverse(),
        familiarDeck: [...state.familiarDeck].reverse(),
        spellDeck: [...state.spellDeck].reverse(),
        dungeonDeck: [...state.dungeonDeck].reverse(),
      };
      expect(chooseAiAction(reversed, difficulty)).toEqual(chooseAiAction(state, difficulty));
      state = playAiTurn(state);
    }
  });
});

describe('difficulty levels', () => {
  it.each([['medium', 'beginner'], ['advanced', 'medium'], ['expert', 'advanced']] as const)('%s beats %s most of the time', (stronger, weaker) => {
    let wins = 0;
    const games = 12;
    for (let game = 0; game < games; game += 1) {
      const levels = game % 2 === 0 ? [stronger, weaker] : [weaker, stronger];
      const winner = calculateFinalScores(playToEnd(aiGame(levels)))[0];
      if (winner.player.name === stronger) wins += 1;
    }
    expect(wins).toBeGreaterThan(games / 2);
  }, 30000);
});
