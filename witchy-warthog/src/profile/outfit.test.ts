import { describe, expect, it } from 'vitest';
import { painted } from '../components/ui/painted';
import { isOwned, WEARABLES, wornOutfit } from './outfit';
import { ALL_TITLES, howToUnlock } from './rewards';
import { emptyStats } from './stats';

const firstGame = () => ({ ...emptyStats(), solo: { played: 1, wins: 0, bestScore: 40, totalScore: 40 } });

describe('outfits', () => {
  it('has a picture of every piece, and a way to earn it', () => {
    WEARABLES.forEach(({ slot, id, unlockedBy, curio }) => {
      expect(painted(slot === 'specs' ? `wear-lens-${id}` : `wear-${id}`), id).toBeTruthy();
      if (!unlockedBy) return;
      expect(curio).toBeUndefined();
      expect(ALL_TITLES).toContain(unlockedBy);
      expect(howToUnlock(unlockedBy)).not.toBe('');
    });
    expect(new Set(WEARABLES.map(({ id }) => id)).size).toBe(WEARABLES.length);
  });

  it('puts on only what was earned', () => {
    const outfit = { hat: 'party', specs: 'round', neck: 'boa' };
    expect(wornOutfit({ outfit }, emptyStats())).toEqual({ specs: 'round' });
    expect(wornOutfit({ outfit }, firstGame())).toEqual({ hat: 'party', specs: 'round' });
  });

  it('wears nothing on profiles from before clothes, in the wrong place, or that do not exist', () => {
    expect(wornOutfit({}, emptyStats())).toEqual({});
    expect(wornOutfit({ outfit: { hat: 'round', specs: '', neck: 'cape' } }, emptyStats())).toEqual({});
  });

  it('keeps the gift of the merchant until it was given', () => {
    const fez = WEARABLES.find(({ id }) => id === 'fez')!;
    expect(isOwned(fez, firstGame())).toBe(false);
    expect(wornOutfit({ outfit: { hat: 'fez' }, curios: { fez: '2027-01-02' } }, emptyStats())).toEqual({ hat: 'fez' });
  });
});
