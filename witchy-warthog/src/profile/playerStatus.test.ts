import { describe, expect, it, vi } from 'vitest';

vi.mock('../firebaseConfig', () => ({ auth: {}, db: {} }));
vi.mock('../services/playerStatus', () => ({}));
vi.mock('../services/connection', () => ({}));

const { isTimeToSay } = await import('./playerStatus');

const NOW = 10_000_000;
const ago = (seconds: number) => NOW - seconds * 1000;

describe('saying where a player is', () => {
  it('repeats itself once a minute, and says news at once', () => {
    expect(isTimeToSay(NOW, ago(30), NOW, false, false)).toBe(false);
    expect(isTimeToSay(NOW, ago(60), NOW, false, false)).toBe(true);
    expect(isTimeToSay(NOW, ago(1), NOW, false, true)).toBe(true);
  });

  it('leaves it to the tab in front', () => {
    expect(isTimeToSay(NOW, ago(60), NOW, true, true)).toBe(false);
    expect(isTimeToSay(NOW, ago(75), NOW, true, false)).toBe(true);
  });

  it('stops once the player has walked away', () => {
    expect(isTimeToSay(NOW, ago(500), ago(16 * 60), false, true)).toBe(false);
  });
});
