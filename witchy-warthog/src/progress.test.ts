import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { applyPlayerAction, buildInitialGameState, endTurnState, type GameState } from './contexts/GameStateContext';
import { deckProgress, emptyDeck, noticeProgress, turnRecap, turnsAfterThis } from './progress';

const newGame = (playerCount = 3) =>
  buildInitialGameState(Array.from({ length: playerCount }, (_, i) => ({ uid: `p${i + 1}`, name: `P${i + 1}` })));
const research = (state: GameState) => {
  const player = state.players[state.currentPlayerIndex];
  return applyPlayerAction(state, player.id, 'researchSpell', { spellId: state.spellsOnOffer[0].id }).nextState;
};
const withTowersLeft = (state: GameState, left: number): GameState => ({ ...state, towerDeck: state.towerDeck.slice(0, Math.max(0, left - 1)), towersOnOffer: left ? state.towersOnOffer : [] });
const first = (state: GameState) => noticeProgress(null, 'game', state).seen;

describe('deck progress', () => {
  it('counts the cards on offer, and keeps the total when one is taken', () => {
    const state = newGame();
    const before = deckProgress(state, 'spells');
    expect(before).toMatchObject({ left: 65, total: 65, isLow: false });
    expect(deckProgress(research(state), 'spells')).toMatchObject({ left: 64, total: 65 });
  });

  it('knows the deck that ended the game and the turns to go', () => {
    const state = newGame();
    expect(emptyDeck(state)).toBeUndefined();
    expect(emptyDeck(withTowersLeft(state, 0))).toBe('towers');
    expect(turnsAfterThis(state)).toBe(2);
  });
});

describe('noticing progress', () => {
  it('says nothing on the first look, even late in a game', () => {
    expect(noticeProgress(null, 'game', { ...withTowersLeft(newGame(), 0), gameEnded: true }).progress).toBeNull();
  });

  it('says nothing when a different game is opened', () => {
    expect(noticeProgress(first(newGame()), 'other', endTurnState(newGame())).progress).toBeNull();
  });

  it('reports the end of a turn once, with what the turn did', () => {
    const state = newGame();
    const acted = noticeProgress(first(state), 'game', research(state));
    expect(acted.progress?.turn).toBeUndefined();
    const ended = noticeProgress(acted.seen, 'game', endTurnState(research(state)));
    expect(ended.progress?.turn).toMatchObject({ fromId: 'p1', toId: 'p2', isNewRound: false });
    expect(ended.progress?.turn?.recap).toEqual([`📜 ${state.spellsOnOffer[0].name}`, '−5 mana']);
    expect(noticeProgress(ended.seen, 'game', endTurnState(research(state))).progress?.turn).toBeUndefined();
  });

  it('does not repeat a turn that the server turned down and that is ended again', () => {
    const state = newGame();
    const ended = noticeProgress(first(state), 'game', endTurnState(state));
    const back = noticeProgress(ended.seen, 'game', state);
    expect(back.progress?.turn).toBeUndefined();
    expect(noticeProgress(back.seen, 'game', endTurnState(state)).progress?.turn).toBeUndefined();
  });

  it('leaves out the recap after missing some turns', () => {
    const state = newGame();
    const later = endTurnState(endTurnState(endTurnState(state)));
    expect(noticeProgress(first(state), 'game', later).progress?.turn).toEqual({ fromId: 'p1', toId: 'p1', isNewRound: true, recap: [] });
  });

  it('warns about a low deck, the final round and the end once each', () => {
    const state = withTowersLeft(newGame(1), 5);
    const low = noticeProgress(first(state), 'game', withTowersLeft(state, 4));
    expect(low.progress?.lowDecks).toMatchObject([{ name: 'towers', left: 4 }]);
    const lower = noticeProgress(low.seen, 'game', withTowersLeft(state, 3));
    expect(lower.progress).toMatchObject({ lowDecks: [], finalRound: false });
    const empty = withTowersLeft(state, 0);
    const final = noticeProgress(lower.seen, 'game', empty);
    expect(final.progress).toMatchObject({ finalRound: true, ended: false });
    const over = noticeProgress(final.seen, 'game', endTurnState(empty));
    expect(over.progress).toMatchObject({ finalRound: false, ended: true });
    expect(noticeProgress(over.seen, 'game', endTurnState(empty)).progress?.ended).toBe(false);
  });
});

it('recaps nothing for a turn without changes', () => {
  expect(turnRecap(newGame(), newGame(), 'nobody')).toEqual([]);
  const state = newGame();
  expect(turnRecap(state, state, 'p1')).toEqual([]);
});
