import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { allSpells } from '../cardLists/spells';
import { noReagents } from '../cardLists/reagents';
import { applyPlayerAction, buildInitialGameState, drawDungeonCardState, type GameState } from '../contexts/GameStateContext';
import { resultForPlayer } from '../profile/stats';
import { playerToMove } from './aiPlayer';
import { moveKey, standInFor, wasPlayedFor } from './standIn';

const newGame = () => buildInitialGameState(['ann', 'bob', 'cat'].map(uid => ({ uid, name: uid })));
const play = (state: GameState) => standInFor(state, moveKey(state));
const act = (state: GameState, id: string, action: string, payload: object = {}) => applyPlayerAction(state, id, action, payload).nextState;
// Plays on until it is someone else's turn.
const playTurn = (start: GameState) => {
  let state = start;
  for (let step = 0; step < 50 && state.currentPlayerIndex === start.currentPlayerIndex; step += 1) state = play(state);
  return state;
};

describe('standing in for a player who left', () => {
  it('takes a whole turn, and says what it did', () => {
    const next = playTurn(newGame());
    expect(next.currentPlayerIndex).toBe(1);
    expect(next.aiMoves?.[0].playerId).toBe('ann');
    expect(wasPlayedFor(next)).toBe(false);
    expect(wasPlayedFor({ ...next, currentPlayerIndex: 0 })).toBe(true);
  });

  it('does nothing once the game has moved on', () => {
    const state = newGame();
    const next = playTurn(state);
    expect(standInFor(next, moveKey(state))).toBe(next);
  });

  it('only ends the turn of a player who had already acted', () => {
    const state = newGame();
    state.players[0].resources.horn = 2;
    const acted = act(state, 'ann', 'convertResourcesToMana', { resource: 'horn', quantity: 1 });
    const next = play(acted);
    expect(next.currentPlayerIndex).toBe(1);
    expect(next.players[0].resources).toEqual(acted.players[0].resources);
  });

  it('answers a choice that was left open, without a second action', () => {
    const state = newGame();
    const bloom = allSpells.find(card => card.effect === 'bloom')!;
    state.players[0].spells = [{ ...bloom, isCast: false, cost: noReagents() }];
    const gathered = act(state, 'ann', 'gatherResources', { cardId: state.players[0].resourceCards[0].id });
    expect(gathered.prompts?.length).toBeGreaterThan(0);
    const next = play(gathered);
    expect(next.currentPlayerIndex).toBe(1);
    expect(next.prompts).toEqual([]);
    expect(next.resources).toEqual(gathered.resources);
  });

  it('leaves the dungeon for a player who left inside it', () => {
    let state: GameState = { ...newGame(), hasActed: true, prompts: [{ kind: 'dungeon' }] };
    state.dungeonDeck = [...state.dungeonDeck].sort((a, b) => Number(a.type === 'treasure') - Number(b.type === 'treasure'));
    state = drawDungeonCardState(state, 'ann').nextState;
    expect(state.players[0].dungeonDrawnThisExpedition).toHaveLength(1);
    const next = play(state);
    expect(next.currentPlayerIndex).toBe(1);
    expect(next.players[0].dungeonDrawnThisExpedition).toEqual([]);
  });

  it('bids or passes for a bidder, and not for anyone else', () => {
    const state = newGame();
    const duel = act(state, 'ann', 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 1 });
    const next = play(duel);
    expect(playerToMove(duel).id).toBe('bob');
    expect(next.duel?.bids.bob !== undefined || next.duel?.passedIds.includes('bob')).toBe(true);
    expect(next.currentPlayerIndex).toBe(0);
  });

  it('can finish a game for everyone, which still counts as an online game', () => {
    let state = newGame();
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) state = play(state);
    expect(state.gameEnded).toBe(true);
    expect(resultForPlayer(state, 'ann', 'ROOM')?.mode).toBe('online');
    // Firestore refuses undefined values.
    const hasUndefined = (value: unknown): boolean =>
      value === undefined || (typeof value === 'object' && value !== null && Object.values(value).some(hasUndefined));
    expect(hasUndefined(state)).toBe(false);
  });
});
