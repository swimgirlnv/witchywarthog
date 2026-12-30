import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { applyPlayerAction, buildInitialGameState, endTurnState, type GameState } from './contexts/GameStateContext';
import { deckProgress, emptyDeck, nightfall, noticeProgress, turnRecap, turnsAfterThis } from './progress';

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

describe('nightfall', () => {
  it('goes from dusk to midnight with the deck that is closest to running out', () => {
    const state = newGame();
    expect(nightfall(state)).toBe(0);
    const later = research(state);
    expect(nightfall(later)).toBeCloseTo(1 / 65);
    expect(nightfall({ ...later, spellDeck: [], spellsOnOffer: [] })).toBe(1);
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
    expect(ended.progress?.turn?.recap).toEqual([`Learned ${state.spellsOnOffer[0].name}`, '−5 mana']);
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

describe('moments', () => {
  it('reports a card that was taken once, with where it lay on the board', () => {
    const state = newGame();
    const spell = state.spellsOnOffer[0];
    const taken = noticeProgress(first(state), 'game', research(state));
    expect(taken.progress?.moments).toMatchObject([{ kind: 'take', playerId: 'p1', deck: 'spells', slot: 0, card: { id: spell.id } }]);
    // Turned down by the server, then done again.
    const back = noticeProgress(taken.seen, 'game', state);
    expect(noticeProgress(back.seen, 'game', research(state)).progress?.moments).toEqual([]);
  });

  it('reports a cast, an achievement, and who a card was taken from', () => {
    const state = research(newGame());
    const next = structuredClone(state);
    const [spell] = next.players[0].spells.splice(0);
    next.players[1].spells.push({ ...spell, isCast: true });
    next.players[1].achievements.push(next.achievementsOnOffer[0]);
    expect(noticeProgress(first(state), 'game', next).progress?.moments).toMatchObject([
      { kind: 'take', playerId: 'p2', fromPlayerId: 'p1' },
      { kind: 'cast', playerId: 'p2' },
      { kind: 'achievement', playerId: 'p2', id: next.achievementsOnOffer[0].id },
    ]);
  });

  it('skips the moments of turns that were missed', () => {
    const state = newGame();
    const later = endTurnState(research(endTurnState(research(state))));
    const missed = noticeProgress(first(state), 'game', later);
    expect(missed.progress?.moments).toEqual([]);
    expect(noticeProgress(missed.seen, 'game', later).progress?.moments).toEqual([]);
  });
});
