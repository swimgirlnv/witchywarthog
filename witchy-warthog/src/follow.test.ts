import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import {
  applyPlayerAction, buildInitialGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState,
  type DungeonCard, type GameState,
} from './contexts/GameStateContext';
import { allSpells } from './cardLists/spells';
import { NO_GLANCE, dungeonEnding, publicRecap, sightOf } from './follow';
import { checkPlan, hasTurnsLeft, makePlan } from './plan';

const newGame = (): GameState => {
  const state = buildInitialGameState([{ uid: 'a', name: 'Ann' }, { uid: 'b', name: 'Bob' }, { uid: 'c', name: 'Cat' }]);
  state.players.forEach(player => { player.resources = { ...player.resources, mana: 60, mandrake: 5 }; });
  return state;
};
const act = (state: GameState, id: string, action: string, payload: object) => {
  const { nextState, result } = applyPlayerAction(state, id, action, payload);
  expect(result).toMatchObject({ ok: true });
  return nextState;
};
const gold = (id: string): DungeonCard => ({ id, type: 'treasure', value: 4, description: '4 gold', image: '' });
const monster = (id: string): DungeonCard => ({ id, type: 'monster', description: 'Ogre', image: '' });
// Cards are drawn from the end.
const inDungeon = (deck: DungeonCard[]) => {
  const state = { ...newGame(), dungeonDeck: [gold('spare'), ...deck] };
  return act(state, 'a', 'summonFamiliar', { familiarId: state.familiarsOnOffer[0].id, action: 'enterDungeon' });
};

describe('following a turn', () => {
  it('names a face-up card, and never a card that is not on offer', () => {
    const state = newGame();
    const spell = state.spellsOnOffer[1];
    expect(sightOf(state, NO_GLANCE).text).toBe('is thinking');
    expect(sightOf(state, { action: 'researchSpell', cardId: spell.id })).toMatchObject({ text: `has an eye on ${spell.name}`, card: { card: spell } });
    expect(sightOf(state, { action: 'researchSpell', cardId: state.spellDeck[0].id }).card).toBeUndefined();
    const hand = state.players[0].resourceCards[0].id;
    expect(sightOf(state, { action: 'gatherResources', cardId: hand })).toEqual({ text: 'is out in the garden, choosing what to gather' });
  });

  it('shows the dungeon card by card, and how it ended', () => {
    const start = inDungeon([monster('m2'), monster('m1'), gold('g1')]);
    const one = drawDungeonCardState(start, 'a').nextState;
    expect(sightOf(one, NO_GLANCE).dungeon).toMatchObject({ hits: 0, maxHits: 2, cards: [{ id: 'g1' }] });
    expect(dungeonEnding(start, one)).toBeNull();
    expect(dungeonEnding(one, endDungeonExpeditionState(one, 'a'))).toBe('got out of the dungeon with 4 gold!');
    const two = drawDungeonCardState(one, 'a').nextState;
    expect(sightOf(two, NO_GLANCE).dungeon?.hits).toBe(1);
    expect(dungeonEnding(two, drawDungeonCardState(two, 'a').nextState)).toBe('was beaten in the dungeon and lost 4 gold!');

    // The card that did it can be seen until the turn is over.
    const beaten = drawDungeonCardState(two, 'a').nextState;
    expect(two.players[0].beatenBy).toBeUndefined();
    expect(beaten.players[0].beatenBy?.hits).toBeGreaterThan(0);
    expect(endTurnState(beaten).players[0]).not.toHaveProperty('beatenBy');
  });

  it('counts the gold for blocked monsters, which a defeat doesn\'t take', () => {
    const lich = (id: string): DungeonCard => ({ ...monster(id), monsterKind: 'Undead' });
    const giant: DungeonCard = { ...monster('ogre'), monsterKind: 'Giant' };
    const delve = (...cards: DungeonCard[]) => {
      let state = inDungeon([...cards].reverse());
      state.players[0].spells = [{ ...allSpells.find(({ effect }) => effect === 'blockGiant')!, isCast: true }];
      return cards.map(() => { const before = state; state = drawDungeonCardState(state, 'a').nextState; return [before, state]; }).pop()!;
    };
    const leave = (state: GameState) => dungeonEnding(state, endDungeonExpeditionState(state, 'a'));
    expect(leave(delve(giant)[1])).toBe('got out of the dungeon with 1 gold!');
    expect(leave(delve(giant, gold('g1'))[1])).toBe('got out of the dungeon with 5 gold!');
    const [before, after] = delve(giant, lich('l1'), lich('l2'));
    expect(dungeonEnding(before, after)).toBe('was beaten in the dungeon but kept 1 gold!');
    const [rich, robbed] = delve(giant, gold('g1'), lich('l1'), lich('l2'));
    expect(dungeonEnding(rich, robbed)).toBe('was beaten in the dungeon and lost 4 gold!');
  });

  it('sums up a turn without mana or gold', () => {
    const before = newGame();
    const after = act(before, 'a', 'convertResourcesToMana', { resource: 'mandrake', quantity: 3 });
    expect(publicRecap(before, after, 'a')).toEqual(['Turned 3 reagents into mana']);
    const spell = before.spellsOnOffer[0];
    expect(publicRecap(before, act(before, 'a', 'researchSpell', { spellId: spell.id }), 'a')).toEqual([`Learned ${spell.name}`]);
  });
});

describe('planning ahead', () => {
  it('keeps a plan that still works, without touching the game', () => {
    const state = newGame();
    const spell = state.spellsOnOffer[0];
    const saved = JSON.stringify(state);
    const plan = makePlan(state, 'b', 'researchSpell', { spellId: spell.id, castNow: false });
    expect(checkPlan(state, 'b', plan)).toEqual({ text: `Research ${spell.name}` });
    expect(JSON.stringify(state)).toBe(saved);
    // Someone else's action doesn't use up the planner's own.
    const later = act(state, 'a', 'researchSpell', { spellId: state.spellsOnOffer[1].id });
    expect(checkPlan(later, 'b', plan).problem).toBeUndefined();
    act(endTurnState(later), 'b', plan.action, plan.payload);
  });

  it('says who took the card', () => {
    const state = newGame();
    const spell = state.spellsOnOffer[0];
    const plan = makePlan(state, 'b', 'researchSpell', { spellId: spell.id, castNow: false });
    expect(checkPlan(act(state, 'a', 'researchSpell', { spellId: spell.id }), 'b', plan).problem).toBe(`Ann took ${spell.name}.`);
  });

  it('follows the value of a reagent', () => {
    const state = newGame();
    state.resources.mandrake = 6;
    const plan = makePlan(state, 'b', 'convertResourcesToMana', { resource: 'mandrake', quantity: 2 });
    expect(checkPlan(state, 'b', plan)).toEqual({ text: 'Convert 2 Mandrake into 12 mana' });
    const check = checkPlan(act(state, 'a', 'convertResourcesToMana', { resource: 'mandrake', quantity: 3 }), 'b', plan);
    expect(check).toMatchObject({ text: 'Convert 2 Mandrake into 6 mana', change: expect.stringContaining('12 mana') });
  });

  it('notices when the mana is gone', () => {
    const state = newGame();
    const plan = makePlan(state, 'b', 'researchSpell', { spellId: state.spellsOnOffer[0].id });
    state.players[1].resources.mana = 2;
    expect(checkPlan(state, 'b', plan).problem).toContain('costs 5 mana');
  });

  it('stops once there are no turns left', () => {
    const state = { ...newGame(), towerDeck: [], towersOnOffer: [], currentPlayerIndex: 1 };
    expect(hasTurnsLeft(state, 'a')).toBe(false);
    expect(hasTurnsLeft(state, 'c')).toBe(true);
    expect(hasTurnsLeft(newGame(), 'a')).toBe(true);
  });
});
