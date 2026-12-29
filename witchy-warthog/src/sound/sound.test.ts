import { describe, expect, it } from 'vitest';
import { WILD, schools } from '../cardLists/schools';
import { playSound } from './sound';
import { SOUNDS } from './synth';

describe('sounds', () => {
  it('has a sound of its own for each school of magic', () => {
    const recipes = [...schools, WILD].map(({ name }) => SOUNDS[name.toLowerCase() as keyof typeof SOUNDS]);
    expect(recipes.every(Boolean)).toBe(true);
    expect(new Set(recipes).size).toBe(8);
  });

  it('stays quiet until the player has clicked something', () => {
    expect(() => playSound('turn')).not.toThrow();
  });
});
