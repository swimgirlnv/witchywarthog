import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { painted } from '../components/ui/painted';
import { CURIOS } from '../merchant';
import { POTIONS } from '../potions';
import { COLLECTIONS, collectionOf, isComplete } from './collections';
import { KEEPSAKES, STARS, starsOf, wonKeepsakes } from './keepsakes';
import { earnedBadges } from './rewards';
import { ALL_CHAPTERS } from './spellbook';
import { applyResult, emptyStats, type GameResult } from './stats';

const stats = emptyStats();
const potions = POTIONS.map(({ id }) => id);
const curios = Object.fromEntries(CURIOS.map(({ id }) => [id, '2026-12-30']));
const book = Object.fromEntries(ALL_CHAPTERS.flatMap(({ entries }) => entries.map(({ id }) => [id, 1])));

const result = (extra: Partial<GameResult>): GameResult => ({
  mode: 'solo', roomCode: null, startedAt: 5, kingdom: 'A', score: 50, rank: 1, playerCount: 2, hardestAi: null,
  totals: { spellsCast: 0, towers: 0, wizards: 0, familiars: 0, treasures: 0, achievementTiles: 0 },
  ...extra,
});

describe('collections', () => {
  it('give nothing to a new player', () => {
    expect(COLLECTIONS.filter(collection => isComplete(collection, { stats }))).toEqual([]);
  });

  it('give their trophy only once the last piece is there', () => {
    expect(isComplete(collectionOf('all-potions'), { stats, potions: potions.slice(1) })).toBe(false);
    expect(isComplete(collectionOf('all-potions'), { stats, potions })).toBe(true);
    const { teapot: _missing, ...most } = curios;
    expect(isComplete(collectionOf('all-curios'), { stats, curios: most })).toBe(false);
    expect(isComplete(collectionOf('all-curios'), { stats, curios })).toBe(true);
    expect(isComplete(collectionOf('all-cards'), { stats, book })).toBe(true);
    expect(isComplete(collectionOf('all-quests'), { stats, book })).toBe(true);
    expect(isComplete(collectionOf('all-quests'), { stats, book: { ...book, 'quest-menagerie': undefined as never } })).toBe(false);
    expect(isComplete(collectionOf('familiar-legend'), { stats: { ...stats, familiarXp: { owl: 850 } } })).toBe(true);
  });
});

describe('keepsakes', () => {
  const ids = (extra: Partial<GameResult>) => wonKeepsakes(applyResult(stats, result(extra))).map(({ id }) => id);

  it('come from beating Queen Glitterhoof, with friends or at the end of the story', () => {
    expect(ids({ mode: 'online', queen: 'sleepy' })).toEqual(['crown']);
    expect(ids({ mode: 'online', queen: 'sleepy', rank: 2 })).toEqual([]);
    expect(ids({ chapter: 'throne' })).toEqual(['crown']);
  });

  it('come with a star for each chapter', () => {
    expect(STARS).toHaveLength(9);
    expect(ids({ chapter: 'garden' })).toEqual(['stars']);
    expect(starsOf({ ...stats, campaign: { garden: 1 } })).toEqual([true, ...Array(8).fill(false)]);
  });

  it('are painted', () => {
    KEEPSAKES.forEach(({ id }) => ['still', 'moving'].forEach(part => expect(painted(`curio-${id}-${part}`), id).toBeTruthy()));
  });
});

describe('the daily challenge', () => {
  it('has a badge for a win', () => {
    const badges = (extra: Partial<GameResult>) => earnedBadges(applyResult(stats, result(extra))).map(({ id }) => id);
    expect(badges({ isDaily: true })).toContain('daily-win');
    expect(badges({ isDaily: true, rank: 2 })).not.toContain('daily-win');
    expect(badges({})).not.toContain('daily-win');
  });
});
