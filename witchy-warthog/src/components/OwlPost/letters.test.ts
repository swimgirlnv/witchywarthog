import { describe, expect, it } from 'vitest';
import type { Friendship } from '../../services/friends';
import type { GameInvite } from '../../services/gameInvites';
import { isOpenInvite, lettersFor, nextLetter } from './letters';

const invite = (code: string, createdAt: number): GameInvite =>
  ({ collection: 'games_default', code, from: 'nettle', to: 'me', friendshipId: 'me_nettle', createdAt });
const friendship = (requestedBy: string, status: Friendship['status'], createdAt: number): Friendship =>
  ({ members: ['me', requestedBy === 'me' ? 'pip' : requestedBy], requestedBy, status, createdAt });

describe('owl post', () => {
  it('carries invites and requests from others, oldest first', () => {
    const letters = lettersFor('me', [invite('ABC123', 30)], [
      friendship('pip', 'pending', 20), friendship('me', 'pending', 5), friendship('nettle', 'accepted', 10),
    ]);
    expect(letters.map(({ kind, from }) => [kind, from])).toEqual([['friend', 'pip'], ['game', 'nettle']]);
  });

  it('brings a letter that was put aside again only when it is sent again', () => {
    const [first] = lettersFor('me', [invite('ABC123', 30)], []);
    const [again] = lettersFor('me', [invite('ABC123', 90)], []);
    expect(nextLetter([first], [first.key], false)).toBeUndefined();
    expect(nextLetter([again], [first.key], false)).toBe(again);
  });

  it('keeps game invites until an online game is over', () => {
    const letters = lettersFor('me', [invite('ABC123', 30)], [friendship('pip', 'pending', 40)]);
    expect(nextLetter(letters, [], true)?.kind).toBe('friend');
    expect(nextLetter(letters, [], false)?.kind).toBe('game');
  });

  it('knows which invites are still good', () => {
    expect(isOpenInvite({ status: 'lobby', players: [{ uid: 'nettle' }] }, 'me')).toBe(true);
    expect(isOpenInvite({ status: 'lobby', players: [{ uid: 'me' }] }, 'me')).toBe(false);
    expect(isOpenInvite({ status: 'playing', players: [] }, 'me')).toBe(false);
    expect(isOpenInvite(null, 'me')).toBe(false);
  });
});
