import { describe, expect, it } from 'vitest';
import { clearLeavers, takeSeats, type Seats } from './seats';

const player = (uid: string, kingdomId: string | null = null) => ({ uid, displayName: uid, kingdomId, kingdomName: null });
const EMPTY: Seats = [null, null, null, null];
const seatedUids = (seats: Seats) => seats.map(seat => seat?.player.uid ?? null);

describe('takeSeats', () => {
  it('seats players in the order they joined', () => {
    expect(seatedUids(takeSeats(EMPTY, [player('a'), player('b')]))).toEqual(['a', 'b', null, null]);
  });

  it('keeps everyone in place when someone leaves, and gives the free seat to the next player', () => {
    const full = takeSeats(EMPTY, [player('a'), player('b'), player('c')]);
    const left = takeSeats(full, [player('a'), player('c')]);
    expect(left[1]).toMatchObject({ player: { uid: 'b' }, isLeaving: true });
    const cleared = clearLeavers(left);
    expect(seatedUids(cleared)).toEqual(['a', null, 'c', null]);
    expect(seatedUids(takeSeats(cleared, [player('a'), player('c'), player('d')]))).toEqual(['a', 'd', 'c', null]);
  });

  it('lets a new player take the place of someone who is still vanishing when the circle is full', () => {
    const full = takeSeats(EMPTY, ['a', 'b', 'c', 'd'].map(uid => player(uid)));
    expect(seatedUids(takeSeats(full, ['a', 'b', 'd', 'e'].map(uid => player(uid))))).toEqual(['a', 'b', 'e', 'd']);
  });

  it('brings back a player who returns while vanishing, with their new kingdom', () => {
    const left = takeSeats(takeSeats(EMPTY, [player('a')]), []);
    expect(takeSeats(left, [player('a', 'ivory-spire')])[0]).toMatchObject({ player: { kingdomId: 'ivory-spire' }, isLeaving: false });
  });
});
