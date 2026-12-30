import { describe, expect, it } from 'vitest';
import rules from '../firestore.rules?raw';
import { REAGENTS } from './cardLists/reagents';
import { painted } from './components/ui/painted';
import { brew, mutter, POTION_LASTS_MS, POTIONS, timeLeft, workingPotion } from './potions';

describe('potions', () => {
  it('has a recipe of its own, a bottle and a place on the profile for each', () => {
    expect(new Set(POTIONS.map(({ recipe }) => [...recipe].sort().join())).size).toBe(POTIONS.length);
    POTIONS.forEach(({ id }) => {
      expect(painted(`potion-${id}`), id).toBeTruthy();
      expect(rules).toContain(`'${id}'`);
    });
  });

  it('brews the same potion in any order', () => {
    POTIONS.forEach(({ id, recipe: [a, b, c] }) => {
      [[a, b, c], [c, a, b], [b, c, a], [c, b, a]].forEach(order => expect(brew(order)?.id).toBe(id));
    });
    expect(brew(['horn', 'horn', 'horn'])).toBeUndefined();
  });

  it('uses every reagent', () => {
    REAGENTS.forEach(reagent => expect(POTIONS.some(({ recipe }) => recipe.includes(reagent)), reagent).toBe(true));
  });

  it('says when two of three were right, but not for potions already found', () => {
    const close = mutter(['toadstool', 'toadstool', 'horn'], [], () => 0);
    expect(close).toBe('Ooh. Two of those belong together.');
    expect(mutter(['toadstool', 'toadstool', 'horn'], POTIONS.map(({ id }) => id), () => 0)).not.toBe(close);
  });

  it('works for a day, and not after the antidote', () => {
    const at = 1000 * POTION_LASTS_MS;
    expect(workingPotion({ id: 'ghost', at }, at + POTION_LASTS_MS - 1)?.name).toBe('Essence of Boo');
    // The clock of whoever drank it can be ahead.
    expect(workingPotion({ id: 'ghost', at }, at - 60000)?.id).toBe('ghost');
    expect(workingPotion({ id: 'ghost', at }, at + POTION_LASTS_MS)).toBeUndefined();
    expect(workingPotion({ id: 'ghost', at }, at - 2 * POTION_LASTS_MS)).toBeUndefined();
    expect(workingPotion({ id: '', at }, at)).toBeUndefined();
    expect(workingPotion(undefined)).toBeUndefined();
  });

  it('rounds the time that is left', () => {
    expect(timeLeft(24 * 3600000)).toBe('24 hours left');
    expect(timeLeft(3600000)).toBe('1 hour left');
    expect(timeLeft(61000)).toBe('2 minutes left');
    expect(timeLeft(5)).toBe('1 minute left');
  });
});
