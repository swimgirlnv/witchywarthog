import { describe, expect, it } from 'vitest';
import { painted } from '../components/ui/painted';
import { COMPANIONS } from './familiars';
import { experienceOf, gainedBetween, growFamiliar, growthOf, MAX_LEVEL, TRICK_LEVELS, TRICKS, tricksAt } from './growth';
import { applyResult, emptyStats, type GameResult, type PlayerStats } from './stats';

const solo = (rank: number): GameResult => ({
  mode: 'solo', roomCode: null, startedAt: 1, kingdom: 'A', score: 50, rank, playerCount: 2, hardestAi: 'medium',
  totals: { spellsCast: 1, towers: 1, wizards: 1, familiars: 1, treasures: 1, achievementTiles: 1 },
});
const play = (stats: PlayerStats, id?: 'cat' | 'owl', rank = 2) => growFamiliar(stats, applyResult(stats, solo(rank)), id);

describe('growing', () => {
  it('starts at level 1 and learns a trick after the first game', () => {
    expect(growthOf(emptyStats(), 'cat')).toMatchObject({ level: 1, progress: 0, stage: { name: 'Little' } });
    expect(tricksAt('cat', growthOf(play(emptyStats(), 'cat'), 'cat').level)).toHaveLength(1);
  });

  it('grows only the familiar that was along', () => {
    const stats = play(play(play(emptyStats(), 'cat', 1), 'owl'));
    expect(experienceOf(stats, 'cat')).toBe(15);
    expect(experienceOf(stats, 'owl')).toBe(10);
    expect(experienceOf(stats, 'fox')).toBe(0);
  });

  it('counts games from before familiars could grow for all of them', () => {
    const before = applyResult(applyResult(emptyStats(), solo(1)), solo(1));
    expect(experienceOf(before, 'fox')).toBe(30);
    const after = play(before, 'cat');
    expect(experienceOf(after, 'cat')).toBe(40);
    expect(experienceOf(after, 'fox')).toBe(30);
  });

  it('stops at the last level', () => {
    let stats = emptyStats();
    for (let game = 0; game < 200; game += 1) stats = play(stats, 'cat');
    expect(growthOf(stats, 'cat')).toMatchObject({ level: MAX_LEVEL, progress: 1, stage: { name: 'Legendary' } });
  });
});

describe('what levels bring', () => {
  it('has something new at every level', () => {
    for (let level = 2; level <= MAX_LEVEL; level += 1) expect(gainedBetween('cat', level - 1, level), `level ${level}`).not.toHaveLength(0);
  });

  it('has a trick for every trick level, with pictures that exist', () => {
    COMPANIONS.forEach(({ id }) => {
      expect(TRICKS[id]).toHaveLength(TRICK_LEVELS.length);
      expect(new Set(TRICKS[id].map(({ move }) => move)).size).toBe(TRICK_LEVELS.length);
      TRICKS[id].flatMap(({ props = [] }) => props).forEach(name => expect(painted(name), name).toBeTruthy());
    });
  });
});
