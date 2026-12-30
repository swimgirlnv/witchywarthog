import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { playAiStep } from './ai/aiPlayer';
import { buildDailyGameState, buildInitialGameState, type GameState } from './contexts/GameStateContext';
import { challengeOf, dayBefore, dayOf, standingsOf, withDailyLuck } from './daily';
import { random, withSeed } from './random';

const DAY = '2026-12-30';
// Two people play the same moves at different times, so everything but the time must match.
const strip = ({ startedAt: _, ...state }: GameState) => state;

const playOut = (day: string) => {
  let state = buildDailyGameState(day, 'ann');
  // An AI plays for the person, because only a full game shows every kind of luck.
  state = { ...state, players: state.players.map(player => ({ ...player, aiDifficulty: 'medium' as const })) };
  for (let step = 0; step < 6000 && !state.gameEnded; step += 1) {
    const current = state;
    state = withDailyLuck(current, () => playAiStep(current));
  }
  return state;
};

afterEach(() => vi.restoreAllMocks());

describe('the shuffle of the day', () => {
  it('deals everyone the same table and cards', () => {
    expect(strip(buildDailyGameState(DAY, 'ann'))).toEqual(strip(buildDailyGameState(DAY, 'ann')));
    const { daily: _, ...mine } = strip(buildDailyGameState(DAY, 'ann'));
    const { daily: __, ...theirs } = strip(buildDailyGameState(DAY, 'bob'));
    expect(mine).toEqual(theirs);
  });

  it('deals another game the next day', () => {
    const cards = (day: string) => buildDailyGameState(day, 'ann').spellDeck.map(card => card.id);
    expect(cards('2026-12-31')).not.toEqual(cards(DAY));
  });

  it('gives the same moves the same outcome, all the way to the end', () => {
    const first = playOut(DAY);
    expect(first.gameEnded).toBe(true);
    expect(strip(playOut(DAY))).toEqual(strip(first));
  });

  it('never uses real chance', () => {
    const chance = vi.spyOn(Math, 'random');
    playOut(DAY);
    expect(chance).not.toHaveBeenCalled();
  });

  it('leaves other games to real chance', () => {
    const chance = vi.spyOn(Math, 'random');
    const state = buildInitialGameState([{ uid: 'a', name: 'A' }]);
    chance.mockClear();
    withDailyLuck(state, random);
    expect(chance).toHaveBeenCalledOnce();
  });

  it('puts chance back after an error', () => {
    expect(() => withSeed('x', () => { throw new Error('oops'); })).toThrow('oops');
    const chance = vi.spyOn(Math, 'random');
    random();
    expect(chance).toHaveBeenCalledOnce();
  });

  it('seats two rivals from other kingdoms every day of the year', () => {
    for (let day = 1; day <= 365; day += 1) {
      const { kingdom, rivals } = challengeOf(dayOf(new Date(2027, 0, day)));
      expect(new Set([kingdom, ...rivals.map(rival => rival.kingdom)]).size).toBe(3);
    }
  });
});

describe('days', () => {
  it('writes them the way the server reads them', () => {
    expect(dayOf(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
  });
});

describe('the leaderboard', () => {
  it('ranks scores, shares places, and puts players without a score last', () => {
    const standings = standingsOf({
      ann: { finishedAt: 1, score: 40, rank: 1 },
      bob: { finishedAt: 1, score: null, rank: 0 },
      cat: {},
      dan: { finishedAt: 1, score: 55, rank: 2 },
      eve: { finishedAt: 1, score: 40, rank: 3 },
      fay: null,
      gus: { finishedAt: 1, score: 0, rank: 3 },
    });
    expect(standings.map(({ uid, place }) => [uid, place])).toEqual([
      ['dan', 1], ['ann', 2], ['eve', 2], ['gus', 4], ['cat', null], ['bob', null],
    ]);
  });
});
