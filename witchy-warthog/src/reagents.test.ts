import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { REAGENTS, noReagents, reagentBundle, type Reagent } from './cardLists/reagents';
import { resourceDeck } from './cardLists/resources';
import {
  applyPlayerAction, buildInitialGameState, endTurnState, upgradeGameState, type GameState,
} from './contexts/GameStateContext';

const newGame = (playerCount = 2) =>
  buildInitialGameState(Array.from({ length: playerCount }, (_, i) => ({ uid: `p${i + 1}`, name: `P${i + 1}` })));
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
      const converted = applyPlayerAction(gathered, 'p1', 'convertResourcesToMana', { resource: reagent, quantity: 3 }).nextState;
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

  it('are equally common on the 56 gathering cards', () => {
    expect(resourceDeck).toHaveLength(56);
    expect(new Set(resourceDeck.map(card => card.id)).size).toBe(56);
    REAGENTS.forEach(reagent => {
      expect(resourceDeck.reduce((total, card) => total + card.gather[reagent], 0)).toBe(24);
      expect(resourceDeck.reduce((total, card) => total + card.increase[reagent], 0)).toBe(16);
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
      state = endTurnState(next);
    }
  });
});

describe('the seven schools', () => {
  it.each([
    ['wizard', 'wizardDeck', 'wizardsOnOffer'], ['tower', 'towerDeck', 'towersOnOffer'],
    ['familiar', 'familiarDeck', 'familiarsOnOffer'], ['spell', 'spellDeck', 'spellsOnOffer'],
  ] as const)('are spread evenly over the %s cards', (_, deck, offer) => {
    const state = newGame();
    const counts: Record<string, number> = {};
    [...state[deck], ...state[offer]].forEach(({ power }) => { counts[power.name] = (counts[power.name] ?? 0) + 1; });
    expect(Object.keys(counts).sort()).toEqual(['Alchemy', 'Conjuring', 'Druidry', 'Enchantment', 'Necromancy', 'Sorcery', 'Thaumaturgy']);
    expect(Math.max(...Object.values(counts)) - Math.min(...Object.values(counts))).toBeLessThanOrEqual(1);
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
