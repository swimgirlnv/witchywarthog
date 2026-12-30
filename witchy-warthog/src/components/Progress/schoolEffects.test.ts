import { describe, expect, it } from 'vitest';
import { schools, WILD } from '../../cardLists/schools';
import { painted } from '../ui/painted';
import { hasEffect, PIECES } from './schoolEffects';

describe('casting effects', () => {
  it('has one for every school', () => {
    [...schools, WILD].forEach(({ name }) => expect(hasEffect(name), name).toBe(true));
  });

  it('has a painting for every piece', () => {
    PIECES.forEach(piece => expect(painted(piece), piece).toBeTruthy());
  });
});
