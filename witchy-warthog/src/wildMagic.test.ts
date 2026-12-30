import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { buildInitialGameState } from './contexts/GameStateContext';
import { wildMagic } from './wildMagic';

const game = { ...buildInitialGameState([{ uid: 'p1', name: 'P1' }, { uid: 'p2', name: 'P2' }]), startedAt: 1767065296000 };
const nights = (startedAt: number | undefined, rounds = 31) =>
  Array.from({ length: rounds }, (_, index) => wildMagic({ ...game, startedAt, turnNumber: index + 1 }));
const starts = Array.from({ length: 300 }, (_, index) => 1767065296000 + index * 7919);

describe('wild magic nights', () => {
  it('is the same for everyone in a game, whoever plays', () => {
    const copy = JSON.parse(JSON.stringify(game));
    for (let turnNumber = 1; turnNumber <= 20; turnNumber += 1) {
      expect(wildMagic({ ...copy, turnNumber, currentPlayerIndex: 1 })).toBe(wildMagic({ ...game, turnNumber }));
    }
  });

  it('comes once in five rounds, never in the first, and never twice in a row', () => {
    for (const startedAt of starts) {
      const seen = nights(startedAt);
      expect(seen[0]).toBeNull();
      for (let round = 1; round < 31; round += 5) expect(seen.slice(round, round + 5).filter(Boolean)).toHaveLength(1);
      seen.forEach((night, index) => { if (night) expect(seen[index + 1] ?? null).toBeNull(); });
    }
  });

  it('shows both kinds within eleven rounds', () => {
    for (const startedAt of starts) expect(new Set(nights(startedAt, 11).filter(Boolean)).size).toBe(2);
  });

  it('differs from game to game', () => {
    expect(new Set(starts.map(startedAt => nights(startedAt, 11).join())).size).toBeGreaterThan(20);
  });

  it('works for old games without a start, and stops when the game ends', () => {
    expect(nights(undefined, 6).filter(Boolean)).toHaveLength(1);
    const round = nights(game.startedAt).findIndex(Boolean) + 1;
    expect(wildMagic({ ...game, turnNumber: round, gameEnded: true })).toBeNull();
  });
});
