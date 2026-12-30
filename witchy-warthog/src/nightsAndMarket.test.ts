import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { playAiStep } from './ai/aiPlayer';
import {
  applyPlayerAction, buildInitialGameState, drawDungeonCardState, endTurnState, type GameState,
} from './contexts/GameStateContext';
import type { HouseRuleId } from './houseRules';
import { familiarPrice, hitsToDefeat, reagentTotal, wildNight } from './rules';
import { wildMagic, type WildMagic } from './wildMagic';

const PLAYERS = [{ uid: 'p1', name: 'P1' }, { uid: 'p2', name: 'P2' }];
const newGame = (...houseRules: HouseRuleId[]) => buildInitialGameState(PLAYERS, { houseRules });
const ids = (cards: { id: string }[]) => cards.map(({ id }) => id).sort();

// The first round of a game that has this kind of night.
const onNight = (night: WildMagic, ...houseRules: HouseRuleId[]): GameState => {
  const state = newGame(...houseRules);
  while (wildMagic(state) !== night) state.turnNumber += 1;
  return state;
};

describe('a game without house rules', () => {
  it('follows the rulebook', () => {
    const state = newGame();
    expect('houseRules' in state).toBe(false);
    expect(hitsToDefeat(state.players[0])).toBe(2);
    expect(state.dungeonDeck.reduce((sum, card) => sum + (card.value ?? 0), 0)).toBe(29);
  });

  it('only shows wild nights', () => {
    expect(wildNight(onNight('full-moon'))).toBeNull();
    expect(wildNight(onNight('meteors'))).toBeNull();
  });
});

describe('wild magic nights', () => {
  it('come once in three rounds, and never in the first', () => {
    const state = newGame('wildNights');
    const nights = Array.from({ length: 13 }, (_, index) => wildNight({ ...state, turnNumber: index + 1 }));
    expect(nights[0]).toBeNull();
    for (let round = 1; round < 13; round += 3) expect(nights.slice(round, round + 3).filter(Boolean)).toHaveLength(1);
  });

  it('halve the price of a familiar under a full moon', () => {
    const state = onNight('full-moon', 'wildNights');
    const [familiar] = state.familiarsOnOffer;
    const price = Math.ceil(familiar.cost / 2);
    expect(familiarPrice(state, state.players[0], familiar)).toBe(price);
    const { nextState, result } = applyPlayerAction(state, 'p1', 'summonFamiliar', { familiarId: familiar.id, action: 'scoreSchool' });
    expect(result.ok).toBe(true);
    expect(nextState.players[0].resources.mana).toBe(20 - price);
  });

  it('give everything on a gather card twice in a meteor shower', () => {
    const state = onNight('meteors', 'wildNights');
    const [card] = state.players[0].resourceCards;
    const { nextState, result } = applyPlayerAction(state, 'p1', 'gatherResources', { cardId: card.id });
    expect(result.ok).toBe(true);
    const gained = reagentTotal(nextState.players[0].resources) - reagentTotal(state.players[0].resources);
    expect(gained).toBe(2 * reagentTotal(card.gather));
  });
});

describe('the cursed dungeon', () => {
  it('doubles the gold and defeats at the first hit', () => {
    const state = newGame('cursedDungeon');
    expect(state.dungeonDeck.reduce((sum, card) => sum + (card.value ?? 0), 0)).toBe(58);
    const monster = state.dungeonDeck.find(({ type }) => type === 'monster')!;
    const inside: GameState = {
      ...state, prompts: [{ kind: 'dungeon' }], dungeonDeck: [...state.dungeonDeck.filter(card => card !== monster), monster],
    };
    expect(drawDungeonCardState(inside, 'p1').nextState.players[0].beatenBy?.id).toBe(monster.id);
  });
});

describe('the restless market', () => {
  it('changes the wizards and spells after each round, and loses no card', () => {
    const start = newGame('restlessMarket');
    const half = endTurnState(start);
    expect(half.spellsOnOffer).toEqual(start.spellsOnOffer);
    const next = endTurnState(half);
    expect(next.turnNumber).toBe(2);
    expect(next.wizardsOnOffer).toHaveLength(2);
    expect(next.spellsOnOffer).toHaveLength(4);
    next.spellsOnOffer.forEach(({ id }) => expect(ids(start.spellsOnOffer)).not.toContain(id));
    next.wizardsOnOffer.forEach(({ id }) => expect(ids(start.wizardsOnOffer)).not.toContain(id));
    expect(ids([...next.spellsOnOffer, ...next.spellDeck])).toEqual(ids([...start.spellsOnOffer, ...start.spellDeck]));
    expect(ids([...next.wizardsOnOffer, ...next.wizardDeck])).toEqual(ids([...start.wizardsOnOffer, ...start.wizardDeck]));
  });

  it('keeps what is left on offer when a deck runs low', () => {
    const state = { ...newGame('restlessMarket'), currentPlayerIndex: 1, spellDeck: [] };
    state.spellsOnOffer = state.spellsOnOffer.slice(0, 1);
    expect(ids(endTurnState(state).spellsOnOffer)).toEqual(ids(state.spellsOnOffer));
  });
});

describe('AI players', () => {
  it.each([['wildNights'], ['cursedDungeon'], ['restlessMarket'], ['wildNights', 'cursedDungeon', 'restlessMarket']] as HouseRuleId[][])('finish a game with %s %s %s', (...rules) => {
    let state = buildInitialGameState(['expert', 'advanced', 'medium'].map((level, index) => (
      { uid: `ai${index}`, name: level, aiDifficulty: level as 'expert' })), { houseRules: rules.filter(Boolean) });
    for (let step = 0; step < 2000 && !state.gameEnded; step += 1) state = playAiStep(state);
    expect(state.gameEnded).toBe(true);
  }, 30000);
});
