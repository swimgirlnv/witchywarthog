import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { REAGENTS, noReagents, reagentBundle, type Reagent, type ReagentBundle } from './cardLists/reagents';
import { resourceDeck } from './cardLists/resources';
import { dungeonCards, trapCards } from './cardLists/dungeon';
import { allFamiliars } from './cardLists/familiars';
import { schools } from './cardLists/schools';
import { allSpells } from './cardLists/spells';
import { allTowers } from './cardLists/towers';
import { allWizards } from './cardLists/wizards';
import {
  applyPlayerAction, buildInitialGameState, endTurnState, upgradeGameState, type GameState,
} from './contexts/GameStateContext';
import { reagentTotal } from './rules';

const newGame = (playerCount = 2) =>
  buildInitialGameState(Array.from({ length: playerCount }, (_, i) => ({ uid: `p${i + 1}`, name: `P${i + 1}` })));
const pickAny = (from: ReagentBundle, count: number) => {
  let left = count;
  return reagentBundle(reagent => {
    const taken = Math.min(from[reagent], left);
    left -= taken;
    return taken;
  });
};
const only = (name: Reagent, amount: number) => reagentBundle(reagent => (reagent === name ? amount : 0));

describe('the seven reagents', () => {
  it('start at 1 mana and can each be gathered, raised and converted', () => {
    expect([...REAGENTS].sort()).toEqual(['eyeOfNewt', 'foxglove', 'horn', 'mandrake', 'nightshade', 'sulphur', 'toadstool']);
    REAGENTS.forEach(reagent => {
      const state = newGame();
      expect(state.resources[reagent]).toBe(1);
      state.players[0].resourceCards = [{ id: 'test', gather: only(reagent, 3), increase: only(reagent, 1) }];
      const gathered = applyPlayerAction(state, 'p1', 'gatherResources', { cardId: 'test' }).nextState;
      expect(gathered.players[0].resources[reagent]).toBe(3);
      expect(gathered.resources[reagent]).toBe(2);
      const converted = applyPlayerAction({ ...gathered, hasActed: false }, 'p1', 'convertResourcesToMana', { resource: reagent, quantity: 3 }).nextState;
      expect(converted.players[0].resources.mana).toBe(26);
      expect(converted.resources[reagent]).toBe(1);
    });
  });

  it('climb to 12 mana and no higher', () => {
    const state = newGame();
    state.resources.sulphur = 11;
    state.players[0].resourceCards = ['a', 'b'].map(id => ({ id, gather: noReagents(), increase: only('sulphur', 1) }));
    const once = applyPlayerAction(state, 'p1', 'gatherResources', { cardId: 'a' }).nextState;
    expect(once.resources.sulphur).toBe(12);
    expect(applyPlayerAction(once, 'p1', 'gatherResources', { cardId: 'b' }).nextState.resources.sulphur).toBe(12);
  });

  it('are on 56 different gathering cards', () => {
    expect(resourceDeck).toHaveLength(56);
    expect(new Set(resourceDeck.map(card => card.id)).size).toBe(56);
    REAGENTS.forEach(reagent => {
      expect(resourceDeck.some(card => card.gather[reagent] > 0)).toBe(true);
      expect(resourceDeck.some(card => card.increase[reagent] > 0)).toBe(true);
    });
  });
});

describe('gathering cards', () => {
  const allCardIds = (state: GameState) =>
    [...state.resourceDeck, ...state.resourceDiscard, ...state.players.flatMap(player => player.resourceCards)].map(card => card.id).sort();

  it.each([1, 2, 6])('deals 3 different cards to each of %i players', count => {
    const state = newGame(count);
    state.players.forEach(player => expect(player.resourceCards).toHaveLength(3));
    expect(allCardIds(state)).toEqual(resourceDeck.map(card => card.id).sort());
  });

  it('replaces each played card and reuses the discards, without losing or copying any', () => {
    let state = newGame();
    for (let turn = 0; turn < 120; turn += 1) {
      const player = state.players[state.currentPlayerIndex];
      const played = player.resourceCards[turn % 3];
      const next = applyPlayerAction(state, player.id, 'gatherResources', { cardId: played.id }).nextState;
      expect(next.players[state.currentPlayerIndex].resourceCards).toHaveLength(3);
      if (state.resourceDeck.length > 0) {
        expect(next.players[state.currentPlayerIndex].resourceCards).not.toContainEqual(played);
      }
      expect(allCardIds(next)).toEqual(resourceDeck.map(card => card.id).sort());
      const over = Math.max(0, reagentTotal(next.players[state.currentPlayerIndex].resources) - 10);
      state = endTurnState(over === 0 ? next : applyPlayerAction(next, player.id, 'choose', {
        reagents: pickAny(next.players[state.currentPlayerIndex].resources, over),
      }).nextState);
    }
  });
});

describe('the decks', () => {
  const countBy = <T,>(cards: T[], key: (card: T) => string | number) => {
    const counts: Record<string, number> = {};
    cards.forEach(card => { counts[key(card)] = (counts[key(card)] ?? 0) + 1; });
    return counts;
  };
  const evenly = (count: number) => Object.fromEntries(schools.map(({ name }) => [name, count]));

  it('have the card counts of the rulebook', () => {
    expect([allWizards, allFamiliars, allTowers, allSpells, resourceDeck].map(cards => cards.length)).toEqual([28, 35, 28, 65, 56]);
    expect(countBy([...dungeonCards, ...trapCards], ({ type }) => type)).toEqual({ monster: 20, treasure: 21, item: 10, trap: 2 });
    [allWizards, allFamiliars, allTowers, allSpells, dungeonCards].forEach((cards: { id: string }[]) => {
      expect(new Set(cards.map(({ id }) => id)).size).toBe(cards.length);
    });
  });

  it('spread wizards, familiars and towers evenly over the seven schools', () => {
    expect(countBy(allWizards, ({ power }) => power.name)).toEqual(evenly(4));
    expect(countBy(allFamiliars, ({ power }) => power.name)).toEqual(evenly(5));
    expect(countBy(allTowers, ({ power }) => power.name)).toEqual(evenly(4));
  });

  it('hold 61 different spells, four of them twice', () => {
    expect(countBy(allSpells, ({ power }) => power.name)).toEqual({
      Alchemy: 9, Conjuring: 8, Druidry: 11, Enchantment: 9, Necromancy: 9, Sorcery: 9, Thaumaturgy: 9, Wild: 1,
    });
    const copies = countBy(allSpells, ({ name, power }) => `${name} (${power.name})`);
    expect(Object.keys(copies)).toHaveLength(61);
    expect(Object.keys(copies).filter(name => copies[name] > 1).sort()).toEqual([
      'Root Cellar (Druidry)', 'Spell Shield (Conjuring)', 'Spell Shield (Thaumaturgy)', 'Trap! (Thaumaturgy)',
    ]);
  });

  it.each([
    [2, 14, [2, 3], [10, 15, 20]], [3, 21, [1, 2, 3], [5, 10, 15, 20]], [4, 28, [1, 2, 3, 4], [5, 10, 15, 20, 25]],
  ])('leave cards out with %i players, and stack towers and familiars by cost', (players, wizards, towerCosts, familiarCosts) => {
    const state = newGame(players);
    expect(state.wizardDeck.length + state.wizardsOnOffer.length).toBe(wizards);
    // Decks are drawn from the end.
    const inOrder = (offer: { cost: number }[], deck: { cost: number }[]) => [...offer, ...[...deck].reverse()].map(({ cost }) => cost);
    expect(inOrder(state.towersOnOffer, state.towerDeck)).toEqual(towerCosts.flatMap(cost => Array(7).fill(cost)));
    expect(inOrder(state.familiarsOnOffer, state.familiarDeck)).toEqual(familiarCosts.flatMap(cost => Array(7).fill(cost)));
    expect(state.spellDeck.length + state.spellsOnOffer.length).toBe(65);
    expect(state.dungeonDeck).toHaveLength(51);
  });
});

describe('games saved with five reagents', () => {
  it('can be finished', () => {
    const old = JSON.parse(JSON.stringify(newGame(), (key, value) =>
      (['sulphur', 'eyeOfNewt', 'resourceDeck', 'resourceDiscard'].includes(key) ? undefined : value)));
    old.players[0].resources.horn = 4;
    const state = upgradeGameState(old);
    expect(state.resources).toMatchObject({ sulphur: 1, eyeOfNewt: 1 });
    expect(state.players[0].resources).toMatchObject({ ...noReagents(), horn: 4, mana: 20 });
    const { nextState, result } = applyPlayerAction(state, 'p1', 'gatherResources', { cardId: state.players[0].resourceCards[0].id });
    expect(result.ok).toBe(true);
    expect(nextState.players[0].resourceCards).toHaveLength(3);
    [...Object.values(nextState.resources), ...Object.values(nextState.players[0].resources)].forEach(amount => expect(amount).not.toBeNaN());
  });
});
