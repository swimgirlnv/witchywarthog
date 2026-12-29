import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { applyPlayerAction, buildInitialGameState, endTurnState, type GameState } from './contexts/GameStateContext';

const newGame = (...names: string[]) => buildInitialGameState(names.map(name => ({ uid: name, name })));

const act = (state: GameState, playerId: string, action: string, payload = {}) => {
  const { nextState, result } = applyPlayerAction(state, playerId, action, payload);
  expect(result.message).toBeTruthy();
  expect(result.ok).toBe(true);
  return nextState;
};
const refused = (state: GameState, playerId: string, action: string, payload = {}) => {
  const { nextState, result } = applyPlayerAction(state, playerId, action, payload);
  expect(result.ok).toBe(false);
  expect(nextState).toBe(state);
};
const start = (state: GameState, playerId: string, bidAmount: number) =>
  act(state, playerId, 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount });
const bid = (state: GameState, playerId: string, bidAmount: number) => act(state, playerId, 'bidInDuel', { bidAmount });
const pass = (state: GameState, playerId: string) => act(state, playerId, 'passDuel');
const find = (state: GameState, id: string) => state.players.find(player => player.id === id)!;
const setMana = (state: GameState, id: string, mana: number): GameState => ({
  ...state,
  players: state.players.map(player => (player.id === id ? { ...player, resources: { ...player.resources, mana } } : player)),
});

describe("Wizard's Duel", () => {
  it('goes round the table until everyone but the highest bidder has passed', () => {
    let state = newGame('ann', 'bob', 'cat');
    const [wizard] = state.wizardsOnOffer;
    state = start(state, 'ann', 2);
    expect(state.duel?.bidderId).toBe('bob');
    state = bid(state, 'bob', 3);
    state = pass(state, 'cat');
    state = bid(state, 'ann', 5);
    // Cat has passed, so she is skipped.
    expect(state.duel?.bidderId).toBe('bob');
    state = pass(state, 'bob');

    expect(state.duel).toBeNull();
    expect(find(state, 'ann').wizards.map(card => card.id)).toEqual([wizard.id]);
    expect(state.players.map(player => player.resources.mana)).toEqual([15, 20, 20]);
    expect(state.wizardsOnOffer).toHaveLength(2);
    expect(state.wizardsOnOffer.map(card => card.id)).not.toContain(wizard.id);
  });

  it('ends the turn of a starter who wins', () => {
    let state = start(newGame('ann', 'bob', 'cat'), 'ann', 2);
    state = pass(pass(state, 'bob'), 'cat');
    refused(state, 'ann', 'gatherResources', { cardId: find(state, 'ann').resourceCards[0].id });
    refused(state, 'ann', 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 1 });
    expect(endTurnState(state).currentPlayerIndex).toBe(1);
  });

  it('lets a starter who loses take any other action, including another duel', () => {
    let state = start(newGame('ann', 'bob', 'cat'), 'ann', 2);
    state = pass(pass(bid(state, 'bob', 3), 'cat'), 'ann');
    expect(find(state, 'bob').wizards).toHaveLength(1);
    expect(find(state, 'bob').resources.mana).toBe(17);
    expect(find(state, 'ann').resources.mana).toBe(20);
    act(state, 'ann', 'gatherResources', { cardId: find(state, 'ann').resourceCards[0].id });

    state = pass(pass(start(state, 'ann', 4), 'bob'), 'cat');
    expect(find(state, 'ann').wizards).toHaveLength(1);
    refused(state, 'ann', 'gatherResources', { cardId: find(state, 'ann').resourceCards[0].id });
  });

  it('gives the starter of a two-player duel only one bid', () => {
    const state = bid(start(newGame('ann', 'bob'), 'ann', 6), 'bob', 7);
    expect(state.duel).toBeNull();
    expect(state.lastDuel).toMatchObject({ starterId: 'ann', winnerId: 'bob', amount: 7, duel: { shortOfManaIds: [] } });
  });

  it('refuses bids that are too low, too high, not whole or out of turn', () => {
    const fresh = newGame('ann', 'bob', 'cat');
    const wizardId = fresh.wizardsOnOffer[0].id;
    [0, -1, 1.5, 21, 'x'].forEach(bidAmount => refused(fresh, 'ann', 'recruitWizard', { wizardId, bidAmount }));
    refused(fresh, 'bob', 'recruitWizard', { wizardId, bidAmount: 1 });

    const state = start(fresh, 'ann', 5);
    [5, 4, 5.5, 21].forEach(bidAmount => refused(state, 'bob', 'bidInDuel', { bidAmount }));
    refused(state, 'cat', 'bidInDuel', { bidAmount: 6 });
    refused(state, 'cat', 'passDuel');
    refused(state, 'ann', 'gatherResources', { cardId: find(state, 'ann').resourceCards[0].id });
    expect(endTurnState(state)).toBe(state);
  });

  it('skips players who do not have enough mana to beat the bid', () => {
    let state = setMana(newGame('ann', 'bob', 'cat'), 'bob', 4);
    state = start(state, 'ann', 4);
    expect(state.duel).toMatchObject({ bidderId: 'cat', passedIds: ['bob'] });
    expect(state.duel?.shortOfManaIds).toEqual(['bob']);
    state = start(setMana(setMana(newGame('ann', 'bob', 'cat'), 'bob', 0), 'cat', 1), 'ann', 1);
    expect(state.lastDuel?.winnerId).toBe('ann');
    // Everyone still gets to see what happened.
    expect(state.lastDuel).toMatchObject({ duel: { shortOfManaIds: ['bob', 'cat'], bids: { ann: 1 } }, wizard: find(state, 'ann').wizards[0] });
  });

  it('ignores a late report that a bidder ran out of time', () => {
    let state = start(newGame('ann', 'bob', 'cat'), 'ann', 2);
    const late = { atBid: 2 };
    state = pass(bid(bid(state, 'bob', 3), 'cat', 4), 'ann');
    expect(state.duel?.bidderId).toBe('bob');
    refused(state, 'bob', 'passDuel', late);
    expect(act(state, 'bob', 'passDuel', { atBid: 4 }).lastDuel?.winnerId).toBe('cat');
  });

  it('claims an achievement at once only for a winner whose turn it is', () => {
    const collector = { id: 'achv-wizard-collector', title: 'Wizard Collector', points: 10 };
    const withFive = (id: string) => {
      const state = { ...newGame('ann', 'bob', 'cat'), achievementsOnOffer: [collector as any] };
      find(state, id).wizards = Array.from({ length: 5 }, (_, index) => ({ ...state.wizardDeck[0], id: `extra${index}` }));
      return state;
    };
    const annWins = pass(pass(start(withFive('ann'), 'ann', 1), 'bob'), 'cat');
    expect(find(annWins, 'ann').achievements).toHaveLength(1);
    expect(annWins.lastDuel?.message).toContain('Wizard Collector');

    let bobWins = pass(pass(bid(start(withFive('bob'), 'ann', 1), 'bob', 2), 'cat'), 'ann');
    expect(find(bobWins, 'bob').achievements).toHaveLength(0);
    bobWins = act(bobWins, 'ann', 'gatherResources', { cardId: find(bobWins, 'ann').resourceCards[0].id });
    bobWins = endTurnState(bobWins);
    bobWins = act(bobWins, 'bob', 'gatherResources', { cardId: find(bobWins, 'bob').resourceCards[0].id });
    expect(find(bobWins, 'bob').achievements).toHaveLength(1);
  });

  it('gives the wizard straight to a player with no rivals', () => {
    const state = start(newGame('ann'), 'ann', 1);
    expect(state.duel).toBeNull();
    expect(find(state, 'ann').wizards).toHaveLength(1);
  });
});
