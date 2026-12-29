import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ room: null as any, save: null as any, wake: () => {} }));
vi.mock('./gameRooms', () => {
  class MoveRefused extends Error {}
  return {
    MoveRefused,
    onWake: (listener: () => void) => { server.wake = listener; return () => {}; },
    roomVersion: (room: any) => `${room.lastMoveId ?? ''}|${room.updatedAt ?? 0}`,
    saveMove: (_code: string, move: any) => server.save(move),
  };
});

import { MoveRefused } from './gameRooms';
import { OnlineGame } from './onlineGame';

// A stand-in for a real game: the only move adds to a total.
const add = (amount: number) => (state: any) => ({ nextState: { ...state, total: state.total + amount }, result: amount });

const saveLikeServer = async (move: any) => {
  if (server.room.lastMoveId === move.id) return server.room;
  const version = `${server.room.lastMoveId ?? ''}|${server.room.updatedAt ?? 0}`;
  const gameState = move.basedOn === version ? move.nextState : move.apply(server.room.gameState);
  if (!gameState) throw new (MoveRefused as any)();
  server.room = { ...server.room, gameState, lastMoveId: move.id, updatedAt: move.at, moveNumber: (server.room.moveNumber ?? 0) + 1 };
  return server.room;
};

const setUp = () => {
  const seen: number[] = [];
  const onRefused = vi.fn();
  const onUnsaved = vi.fn();
  const game = new OnlineGame({
    code: 'ROOM', upgrade: state => ({ ...state }), onState: (state: any) => seen.push(state.total), onUnsaved, onRefused,
  });
  game.receive(server.room);
  return { game, seen, onRefused, onUnsaved };
};
const settle = () => new Promise(resolve => setTimeout(resolve, 10));

describe('OnlineGame', () => {
  beforeEach(() => {
    server.room = { gameState: { total: 0 }, updatedAt: 1, moveNumber: 1 };
    server.save = saveLikeServer;
  });

  it('shows a move at once and saves moves in order', async () => {
    const { game, seen, onUnsaved } = setUp();
    expect(game.act(add(1))).toBe(1);
    game.act(add(2));
    expect(seen).toEqual([0, 1, 3]);
    await settle();
    expect(server.room.gameState.total).toBe(3);
    expect(seen).toEqual([0, 1, 3]);
    expect(onUnsaved).toHaveBeenLastCalledWith(false);
  });

  it('never goes back to an older copy of the room', async () => {
    const { game, seen } = setUp();
    const old = server.room;
    game.act(add(1));
    await settle();
    game.receive({ ...server.room, gameState: { total: 9 }, lastMoveId: 'rival', moveNumber: 3 });
    game.receive(old);
    expect(seen).toEqual([0, 1, 9]);
  });

  it('makes a move only once when the answer to the first try got lost', async () => {
    let tries = 0;
    server.save = async (move: any) => {
      const room = await saveLikeServer(move);
      tries += 1;
      if (tries === 1) throw Object.assign(new Error('Connection failed.'), { code: 'unavailable' });
      return room;
    };
    const { game } = setUp();
    game.act(add(5));
    await settle();
    server.wake();
    await settle();
    expect(tries).toBe(2);
    expect(server.room.gameState.total).toBe(5);
  });

  it('works moves out again when a rival changed the game first', async () => {
    const { game, seen } = setUp();
    server.room = { ...server.room, gameState: { total: 100 }, lastMoveId: 'rival', updatedAt: 2, moveNumber: 2 };
    game.act(add(1));
    game.act(add(1));
    await settle();
    expect(server.room.gameState.total).toBe(102);
    expect(seen.at(-1)).toBe(102);
  });

  it('goes back to the real state when a move is refused', async () => {
    server.save = async () => { throw new (MoveRefused as any)(); };
    const { game, seen, onRefused, onUnsaved } = setUp();
    game.act(add(1));
    await settle();
    expect(seen).toEqual([0, 1, 0]);
    expect(onRefused).toHaveBeenCalledOnce();
    expect(onUnsaved).toHaveBeenLastCalledWith(false);
  });
});
