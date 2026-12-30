import { describe, expect, it } from 'vitest';
import { isMostlyInView, isSliver, keepInReach } from './windowPlace';

const screen = { width: 1440, height: 900 };

describe('moving a window', () => {
  it('leaves a window where it is dropped', () => {
    expect(keepInReach({ left: 300, top: 200 }, 1020, 80, screen)).toEqual({ left: 300, top: 200 });
  });

  it('keeps the heading on the screen on every side', () => {
    expect(keepInReach({ left: -5000, top: -5000 }, 1020, 80, screen)).toEqual({ left: -840, top: 8 });
    expect(keepInReach({ left: 5000, top: 5000 }, 1020, 80, screen)).toEqual({ left: 1260, top: 820 });
  });

  it('keeps all of a window that is narrower than the part to hold', () => {
    expect(keepInReach({ left: -50, top: 100 }, 120, 60, screen).left).toBe(0);
  });

  it('knows when hardly anything shows under the heading', () => {
    expect(isSliver(800, 80, screen)).toBe(true);
    expect(isSliver(500, 80, screen)).toBe(false);
  });

  it('knows when most of a window is out of view', () => {
    const size = { width: 1020, height: 700 };
    expect(isMostlyInView({ left: 210, top: 100 }, size, screen)).toBe(true);
    expect(isMostlyInView({ left: 210, top: 600 }, size, screen)).toBe(false);
    expect(isMostlyInView({ left: -700, top: 100 }, size, screen)).toBe(false);
  });
});
