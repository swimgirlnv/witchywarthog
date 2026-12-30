import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { playAiStep } from './ai/aiPlayer';
import { characterById } from './ai/characters';
import { noReagents } from './cardLists/reagents';
import { buildSoloGameState, type GameState } from './contexts/GameStateContext';
import { HOLIDAYS, holidayDates, holidayOn, holidayOptions, nextHoliday, wonHoliday, type Holiday } from './holidays';
import { houseRule } from './houseRules';
import { CIRCLE_STYLES } from './profile/flair';
import { BADGES, earnedBadges, isUnlocked } from './profile/rewards';
import { applyResult, emptyStats, resultForPlayer } from './profile/stats';
import { gatherLimit, reagentTotal, shownReagents, wildNight } from './rules';
import { returnPathOf } from './shareLinks';

const [newYear] = HOLIDAYS;
const start = (holiday: Holiday, startedAt = Date.now()): GameState => ({
  ...buildSoloGameState(
    'Me', holiday.rivals.map(({ id, difficulty }) => ({ name: characterById(id).name, difficulty })), undefined, holidayOptions(holiday),
  ),
  startedAt,
});
const me = (state: GameState) => state.players.find(player => !player.aiDifficulty)!;
const finish = (holiday: Holiday, startedAt: Date, myGold = 50): GameState => {
  const state = start(holiday, startedAt.getTime());
  state.players.forEach(player => { player.resources.gold = player.aiDifficulty ? 20 : myGold; });
  return { ...state, gameEnded: true };
};

describe('the calendar', () => {
  it('starts and ends at midnight, also past the end of the year', () => {
    const on = (...date: [number, number, number, number, number]) => holidayOn(new Date(...date))?.id;
    expect(on(2026, 11, 28, 23, 59)).toBeUndefined();
    expect(on(2026, 11, 29, 0, 0)).toBe('new-year');
    expect(on(2027, 0, 3, 23, 59)).toBe('new-year');
    expect(on(2027, 0, 4, 0, 0)).toBeUndefined();
    expect(on(2027, 1, 14, 12, 0)).toBe('valentine');
    expect(on(2027, 9, 31, 12, 0)).toBe('halloween');
    expect(on(2027, 11, 26, 12, 0)).toBe('yule');
    expect(on(2027, 11, 27, 12, 0)).toBeUndefined();
  });

  it('never has two at once, and always knows the next one', () => {
    for (let day = 0; day < 366; day += 1) {
      const date = new Date(2028, 0, 1 + day, 12);
      const on = HOLIDAYS.filter(holiday => holidayOn(date) === holiday || holiday === nextHoliday(date));
      expect(on.length).toBeGreaterThan(0);
    }
    expect(nextHoliday(new Date(2027, 0, 4)).id).toBe('valentine');
    expect(nextHoliday(new Date(2027, 11, 27)).id).toBe('new-year');
    const taken = Array.from({ length: 366 }, (_, day) => new Date(2028, 0, 1 + day, 12))
      .map(date => HOLIDAYS.filter(holiday => holidayOn(date) === holiday).length);
    expect(Math.max(...taken)).toBe(1);
    expect(holidayDates(newYear)).toBe('December 29 to January 3');
  });
});

describe('a holiday challenge', () => {
  it.each(HOLIDAYS.map(holiday => [holiday.id, holiday] as const))('can be played to the end: %s', (id, holiday) => {
    holiday.rules.forEach(rule => expect(houseRule(rule)).toBeDefined());
    let state = start(holiday);
    expect(state).toMatchObject({ holiday: id, roundLimit: holiday.rounds, houseRules: holiday.rules });
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) state = playAiStep(state, Math.random, 'medium');
    expect(state.gameEnded).toBe(true);
    expect(state.turnNumber).toBeLessThanOrEqual(holiday.rounds + 1);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it('is won only by a game that was won and began in time', () => {
    const inTime = finish(newYear, new Date(2027, 0, 3, 23, 50));
    expect(wonHoliday(inTime, me(inTime).id)).toBe(newYear);
    const late = finish(newYear, new Date(2027, 0, 4, 0, 1));
    expect(wonHoliday(late, me(late).id)).toBeUndefined();
    const lost = finish(newYear, new Date(2027, 0, 1), 0);
    expect(wonHoliday(lost, me(lost).id)).toBeUndefined();
    expect(wonHoliday({ ...inTime, endedEarly: true }, me(inTime).id)).toBeUndefined();
    expect(wonHoliday({ ...inTime, holiday: undefined }, me(inTime).id)).toBeUndefined();
  });

  it('gives its badge, title and circle for good', () => {
    const state = finish(newYear, new Date(2027, 0, 1));
    const stats = applyResult(emptyStats(), resultForPlayer(state, me(state).id, null)!);
    expect(stats.holidays).toEqual({ 'new-year': 1 });
    expect(earnedBadges(stats).map(({ name }) => name)).toContain('Midnight Hog');
    expect(earnedBadges(emptyStats())).toHaveLength(0);
    expect(isUnlocked(CIRCLE_STYLES.find(({ id }) => id === 'fireworks')!, stats)).toBe(true);
    // Every holiday has a badge and something to show off.
    HOLIDAYS.forEach(({ id, badge }) => {
      expect(BADGES.find(({ id: badgeId }) => badgeId === `holiday-${id}`)?.name).toBe(badge);
      expect(CIRCLE_STYLES.some(({ unlockedBy }) => unlockedBy === badge)).toBe(true);
    });
  });

  it('can be opened by a player who signs in first', () => {
    expect(returnPathOf({ returnPath: '/holiday' })).toBe('/holiday');
  });
});

describe('the midnight fireworks', () => {
  it('double the gather cards in the last three rounds only', () => {
    const state = start(newYear);
    const nights = Array.from({ length: 10 }, (_, index) => wildNight({ ...state, turnNumber: index + 1 }));
    expect(nights).toEqual([...Array(7).fill(null), 'fireworks', 'fireworks', 'fireworks']);
    const shown = { ...noReagents(), mandrake: 2, horn: 3 };
    [7, 8].forEach(turnNumber => {
      const doubled = shownReagents({ ...state, turnNumber }, shown);
      expect(reagentTotal(doubled)).toBe(turnNumber === 8 ? 10 : 5);
      expect(gatherLimit({ ...state, turnNumber }, me(state), doubled)).toBe(turnNumber === 8 ? 10 : 3);
    });
  });
});
