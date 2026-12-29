import { describe, expect, it, vi } from 'vitest';

vi.mock('../firebaseConfig', () => ({ auth: {} }));

import { STAY_SIGNED_IN_DAYS, isSignInExpired } from './signIn';

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.UTC(2027, 0, 31);
const daysAgo = (days: number) => String(now - days * DAY_MS);

describe('isSignInExpired', () => {
  it('keeps the sign-in up to the limit and ends it after', () => {
    expect(isSignInExpired(daysAgo(0), now)).toBe(false);
    expect(isSignInExpired(daysAgo(STAY_SIGNED_IN_DAYS), now)).toBe(false);
    expect(isSignInExpired(daysAgo(STAY_SIGNED_IN_DAYS + 1), now)).toBe(true);
  });

  it('keeps the sign-in when no visit was recorded', () => {
    expect(isSignInExpired(null, now)).toBe(false);
    expect(isSignInExpired('not a time', now)).toBe(false);
  });
});
