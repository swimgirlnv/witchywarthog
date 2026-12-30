import { describe, expect, it } from 'vitest';
import { CARD_BACK_STYLES, CIRCLE_STYLES, flairOf, flairUnlockedBy } from './flair';
import { ALL_TITLES, howToUnlock } from './rewards';
import { emptyStats } from './stats';

const firstGame = () => ({ ...emptyStats(), solo: { played: 1, wins: 0, bestScore: 40, totalScore: 40 } });

describe('flair', () => {
  it('shows only what the stats have unlocked', () => {
    const chosen = { title: 'First Tracks', cardBack: 'moss', circle: 'prism' };
    expect(flairOf(chosen, emptyStats())).toMatchObject({ title: 'Piglet Apprentice', cardBack: { id: 'painted' }, circle: { id: 'kingdom' } });
    expect(flairOf(chosen, firstGame())).toMatchObject({ title: 'First Tracks', cardBack: { id: 'moss' }, circle: { id: 'kingdom' } });
  });

  it('gives profiles saved before flair existed the plain look', () => {
    expect(flairOf({ title: '', familiar: 'owl' }, firstGame()).familiar?.name).toBe('Enchanted Owl');
    expect(flairOf({ title: '', familiar: 'kraken' }, firstGame()).familiar).toBeUndefined();
    expect(flairOf({ title: '' }, firstGame())).toMatchObject({ cardBack: { id: 'painted' }, circle: { id: 'kingdom' } });
  });

  it('is unlocked only by ranks and badges that exist', () => {
    [...CARD_BACK_STYLES, ...CIRCLE_STYLES].forEach(({ unlockedBy }) => {
      if (!unlockedBy) return;
      expect(ALL_TITLES).toContain(unlockedBy);
      expect(howToUnlock(unlockedBy)).not.toBe('');
    });
    expect(flairUnlockedBy('First Tracks')).toEqual(['Kangaroo Kinetist avatar', 'Mossy card back', 'Starlight magic circle', 'Party Hat for your familiar']);
  });
});
