import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { dungeonCards } from './cardLists/dungeon';
import { allSpells } from './cardLists/spells';
import {
  applyPlayerAction, buildInitialGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState, type GameState,
} from './contexts/GameStateContext';
import { recapMoments } from './recap';

const newGame = () => {
  const state = buildInitialGameState(['p1', 'p2'].map(uid => ({ uid, name: uid })));
  state.achievementsOnOffer = [];
  return state;
};
const act = (state: GameState, id: string, action: string, payload = {}) => {
  const { nextState, result } = applyPlayerAction(state, id, action, payload);
  expect(result).toMatchObject({ ok: true });
  return nextState;
};
const moment = (state: GameState, id: string) => recapMoments(state).find(found => found.id === id);
const card = (id: string) => dungeonCards.find(found => found.id === `dungeon-${id}`)!;
const spell = (effect: string) => ({ ...allSpells.find(found => found.effect === effect)!, isCast: true });

// Draws the cards in the order given. Two hits are a defeat.
const delve = (state: GameState, ...ids: string[]) => {
  let next: GameState = { ...state, prompts: [{ kind: 'dungeon' }], dungeonDeck: [card('gold-1-1'), ...ids.map(card).reverse()] };
  ids.forEach(() => { next = drawDungeonCardState(next, 'p1').nextState; });
  return next;
};

describe('the recap', () => {
  it('has nothing to tell about a game in which nothing happened', () => {
    expect(recapMoments(newGame())).toEqual([]);
  });

  it('remembers the deepest trip out of the dungeon', () => {
    let state = endDungeonExpeditionState(delve(newGame(), 'gold-2-1', 'goblin', 'ring'), 'p1');
    state = endDungeonExpeditionState(delve(state, 'gold-2-2'), 'p1');
    expect(moment(state, 'run')).toMatchObject({ headline: '3 cards deep', detail: 'Took 1 hit and got out with 2 gold and 1 item.' });
    expect(moment(state, 'defeat')).toBeUndefined();
  });

  it('counts the gold for blocked monsters', () => {
    const state = newGame();
    state.players[0].spells = [spell('blockGoblin')];
    expect(moment(endDungeonExpeditionState(delve(state, 'gold-2-1', 'goblin'), 'p1'), 'run')).toMatchObject({ detail: 'Took no hits and got out with 3 gold.' });
  });

  it('remembers what a defeat cost, but not one that cost nothing', () => {
    expect(moment(delve(newGame(), 'goblin', 'medusa'), 'defeat')).toBeUndefined();
    const state = delve(newGame(), 'gold-2-1', 'ring', 'goblin', 'medusa');
    expect(moment(state, 'defeat')).toMatchObject({ headline: 'Lost 2 gold and 1 item', detail: 'The last blow in the dungeon came from Medusa.' });
    expect(moment(state, 'run')).toBeUndefined();
  });

  it('remembers the highest winning bid and the best trade', () => {
    let state = newGame();
    const [wizard] = state.wizardsOnOffer;
    state = act(state, 'p1', 'recruitWizard', { wizardId: wizard.id, bidAmount: 3 });
    state = act(state, 'p2', 'bidInDuel', { bidAmount: 7 });
    expect(moment(state, 'bid')).toMatchObject({ player: { id: 'p2' }, headline: '7 mana', detail: `Won ${wizard.name} against 1 other bidder.` });
    state.players[0].resources.horn = 2;
    state.resources.horn = 6;
    state = act(state, 'p1', 'convertResourcesToMana', { resource: 'horn', quantity: 2 });
    expect(moment(state, 'trade')).toMatchObject({ player: { id: 'p1' }, headline: '12 mana' });
  });

  it('remembers the turn that brought the most points', () => {
    const state = newGame();
    state.players[0].resources.gold += 4;
    let next = endTurnState(state);
    next.players[1].resources.gold += 9;
    next = endTurnState(next);
    next.players[0].resources.gold += 5;
    next = endTurnState(next);
    expect(moment(next, 'turn')).toMatchObject({ player: { id: 'p2' }, headline: '+9 VP', detail: 'All in one turn, in round 1.' });
    expect(next.players[0].feats?.turn).toEqual({ vp: 5, round: 2 });
  });

  it('does not guess the first turn after an older game is opened', () => {
    const state = { ...newGame(), turnNumber: 5 };
    state.players[0].resources.gold = 30;
    expect(moment(endTurnState(state), 'turn')).toBeUndefined();
  });

  it('ranks spells by the points and gold they brought in, and then by their price', () => {
    const state = newGame();
    state.players[0].spells = [spell('crystalBall')];
    state.players[1].spells = [spell('miracle'), spell('creation')];
    expect(moment(state, 'spell')).toMatchObject({ headline: 'Creation', detail: 'Took 4 reagents to cast.' });
    state.players[0].spells.push({ ...spell('hoardMana') });
    state.players[0].resources.mana = 21;
    expect(moment(state, 'spell')).toMatchObject({ headline: 'Hoard Mana', detail: 'Brought in 3 VP at the end.' });
  });

  it('counts the gold from a spell that works at once, and from one that asks first', () => {
    const state = newGame();
    const tax = { ...spell('wandTax'), isCast: false };
    const transmute = { ...spell('transmute'), isCast: false };
    state.players[0].spells = [tax, transmute];
    Object.assign(state.players[0].resources, { mandrake: 2, eyeOfNewt: 7, sulphur: 1 });
    let next = act({ ...state, prompts: [{ kind: 'cast', many: true }] }, 'p1', 'choose', { choiceId: tax.id });
    expect(next.players[0].spells[0].goldGained).toBe(next.players[0].resources.gold);
    next = act(next, 'p1', 'choose', { choiceId: transmute.id });
    next = act(next, 'p1', 'choose', { reagents: { ...Object.fromEntries(Object.keys(transmute.cost).map(key => [key, 0])), eyeOfNewt: 4 } });
    expect(next.players[0].spells[1].goldGained).toBe(2);
  });
});
