import { describe, expect, it } from 'vitest';
import { FORTUNES, nextFortune } from './fortunes';
import { partOfDay } from './hour';
import { seasonOf } from './season';

describe('partOfDay', () => {
  it('follows the clock around midnight and at every change', () => {
    expect([0, 4, 5, 7, 8, 16, 17, 19, 20, 23].map(partOfDay)).toEqual([
      'night', 'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night',
    ]);
  });
});

describe('seasonOf', () => {
  it('knows every month', () => {
    expect(Array.from({ length: 12 }, (_, month) => seasonOf(month))).toEqual([
      'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter',
    ]);
  });
});

describe('nextFortune', () => {
  it('never repeats the last one and always exists', () => {
    for (let last = -1; last <= FORTUNES.length; last += 1) {
      for (const random of [0, 0.5, 0.9999]) {
        const next = nextFortune(last, () => random);
        expect(next).not.toBe(last);
        expect(FORTUNES[next]).toBeTruthy();
      }
    }
  });
});
