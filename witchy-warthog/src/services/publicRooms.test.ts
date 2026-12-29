import { describe, expect, it, vi } from 'vitest';

vi.mock('../firebaseConfig', () => ({ db: {} }));

import { joinablePublicRooms, type GameRoom } from './gameRooms';

const NOW = 1_000_000_000;
const MINUTE = 60_000;

const room = (code: string, playerUids: string[], ageMs: number, checkedInMsAgo = 0): GameRoom => ({
  code,
  hostUid: playerUids[0],
  status: 'lobby',
  visibility: 'public',
  createdAt: NOW - ageMs,
  updatedAt: NOW - checkedInMsAgo,
  players: playerUids.map(uid => ({ uid, displayName: uid, kingdomId: null, kingdomName: null })),
  gameState: null,
});

const codes = (rooms: GameRoom[], uid = 'me') =>
  joinablePublicRooms(rooms, uid, NOW).map(({ code }) => code);

describe('joinablePublicRooms', () => {
  it('lists the newest lobby first', () => {
    expect(codes([room('OLD', ['a'], 9 * MINUTE), room('NEW', ['b'], MINUTE)])).toEqual(['NEW', 'OLD']);
  });

  it('hides lobbies whose host has gone', () => {
    expect(codes([room('GONE', ['a'], 60 * MINUTE, 6 * MINUTE), room('OPEN', ['b'], 60 * MINUTE, MINUTE)])).toEqual(['OPEN']);
  });

  it('hides full lobbies, except from the players in them', () => {
    const full = room('FULL', ['a', 'b', 'c', 'd'], MINUTE);
    expect(codes([full])).toEqual([]);
    expect(codes([full], 'd')).toEqual(['FULL']);
  });
});
