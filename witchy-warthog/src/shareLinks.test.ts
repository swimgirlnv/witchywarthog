import { describe, expect, it } from 'vitest';
import { friendLinkPath, gameLinkPath, returnPathOf, returnState } from './shareLinks';

describe('share links', () => {
  it('survive the sign-in page', () => {
    expect(returnPathOf(returnState(gameLinkPath('abc123')))).toBe('/join/ABC123');
    expect(returnPathOf(returnState(friendLinkPath('ABCD2345')))).toBe('/friend/ABCD2345');
  });

  it('fall back to the games page', () => {
    expect(returnPathOf(null)).toBe('/join');
    expect(returnPathOf(returnState('/daily'))).toBe('/daily');
    expect(returnPathOf(returnState('//evil.example'))).toBe('/join');
  });
});
