import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { playAiStep } from './ai/aiPlayer';
import { REAGENTS, TRACK_MAX } from './cardLists/reagents';
import {
  applyPlayerAction, buildInitialGameState, endTurnState, type GameState,
} from './contexts/GameStateContext';
import {
  DUEL_PRIZE_GOLD, FAMILIAR_GIFT_GOLD, HOUSE_RULES, MANY_MEDALS, QUICK_START_MANA, SHORT_GAME_ROUNDS, hasRule, hatRule, isQuick, quickRounds,
  rulesOnOffer, struckReagent, withLength,
  type HouseRuleId,
} from './houseRules';
import { hasTurnsLeft } from './plan';
import { isFinalRound } from './rules';

const newGame = (...houseRules: HouseRuleId[]) =>
  buildInitialGameState([{ uid: 'a', name: 'Ann' }, { uid: 'b', name: 'Bob' }], { houseRules });
const act = (state: GameState, action: string, payload = {}) => applyPlayerAction(state, 'a', action, payload);
const nextRound = (state: GameState) => endTurnState(endTurnState(state));

afterEach(() => { vi.restoreAllMocks(); });

describe('house rules', () => {
  it('leaves a normal game alone', () => {
    const state = newGame();
    expect('houseRules' in state).toBe(false);
    expect(HOUSE_RULES.some(({ id }) => hasRule(state, id))).toBe(false);
    expect(act(state, 'enterDungeon').result.ok).toBe(false);
  });

  it('makes research free', () => {
    const state = newGame('freeResearch');
    state.players[0].resources.mana = 0;
    const { nextState, result } = act(state, 'researchSpell', { spellId: state.spellsOnOffer[0].id });
    expect(result.ok).toBe(true);
    expect(nextState.players[0].resources.mana).toBe(0);
  });

  it('opens the dungeon to everyone', () => {
    const { nextState, result } = act(newGame('openDungeon'), 'enterDungeon');
    expect(result.ok).toBe(true);
    expect(nextState.prompts).toContainEqual(expect.objectContaining({ kind: 'dungeon' }));
  });

  it('pays the winner of a duel, but not the loser', () => {
    const state = newGame('duelPrize');
    const opened = act(state, 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 1 }).nextState;
    const { nextState } = applyPlayerAction(opened, 'b', 'bidInDuel', { bidAmount: 2 });
    expect(nextState.players.map(({ resources }) => resources.gold)).toEqual([0, DUEL_PRIZE_GOLD]);
  });

  it('has familiars bring gold', () => {
    const state = newGame('familiarGifts');
    const [familiar] = state.familiarsOnOffer;
    const { nextState } = act(state, 'summonFamiliar', { familiarId: familiar.id, action: 'gatherResourcesAndCastSpells' });
    expect(nextState.players[0].resources.gold).toBe(FAMILIAR_GIFT_GOLD);
  });

  it('strikes another reagent each round and lets the last one crash', () => {
    let state = newGame('storm');
    for (let round = 1; round < 12; round += 1) {
      const struck = struckReagent(state.startedAt!, round);
      expect(state.resources[struck]).toBe(TRACK_MAX);
      state = nextRound(state);
      expect(state.resources[struck]).toBe(1);
    }
  });

  it('starts with reagents and more medals', () => {
    const state = newGame('richHarvest', 'manyMedals');
    REAGENTS.forEach(reagent => expect(state.players[1].resources[reagent]).toBe(1));
    expect(state.achievementsOnOffer).toHaveLength(MANY_MEDALS);
  });

  it('ends a short game on time, after everyone had the same number of turns', () => {
    let state = newGame('shortGame');
    while (state.turnNumber < SHORT_GAME_ROUNDS) {
      expect(isFinalRound(state)).toBe(false);
      state = nextRound(state);
    }
    expect(isFinalRound(state)).toBe(true);
    const last = endTurnState(state);
    expect(last.gameEnded).toBe(false);
    expect([hasTurnsLeft(last, 'a'), hasTurnsLeft(state, 'b')]).toEqual([false, true]);
    expect(endTurnState(last).gameEnded).toBe(true);
  });

  it('gives a quick game a head start and fewer rounds', () => {
    const state = newGame('quickGame');
    const normal = newGame();
    expect(state.roundLimit).toBe(quickRounds(2, 0));
    state.players.forEach(({ resources }, index) => {
      expect(resources.mana).toBe(normal.players[index].resources.mana + QUICK_START_MANA);
      REAGENTS.forEach(reagent => expect(resources[reagent]).toBe(1));
    });
    const solo = buildInitialGameState([{ uid: 'a', name: 'Ann' }, { uid: 'b', name: 'Bob', aiDifficulty: 'medium' }], { houseRules: ['quickGame'] });
    expect(solo.roundLimit).toBe(quickRounds(1, 1));
    expect(quickRounds(1, 5)).toBeLessThan(quickRounds(1, 1));
    expect(quickRounds(4, 0)).toBeLessThan(quickRounds(2, 0));
  });

  it('keeps the other house rules when the length changes', () => {
    const quick = withLength(['duelPrize', 'shortGame', 'richHarvest'], true);
    expect(quick).toEqual(['quickGame', 'duelPrize']);
    expect(withLength(quick, true)).toEqual(quick);
    expect(withLength(quick, false)).toEqual(['duelPrize']);
    expect(isQuick(undefined)).toBe(false);
    expect(rulesOnOffer([])).toEqual(HOUSE_RULES);
    expect(rulesOnOffer(quick).map(({ id }) => id)).not.toContain('shortGame');
  });

  it('has the hat move on every 2 rounds', () => {
    expect([1, 2, 3, 4, 5].map(hatRule)).toEqual(['freeResearch', 'freeResearch', 'duelPrize', 'duelPrize', 'openDungeon']);
    const state = newGame('wildHat');
    expect(hasRule(state, 'freeResearch')).toBe(true);
    expect(hasRule({ ...state, turnNumber: 3 }, 'freeResearch')).toBe(false);
  });

  it.each([...HOUSE_RULES.map(({ id }) => id), 'wildHat' as const, 'quickGame' as const])('lets AI players finish a game with %s', id => {
    let state = buildInitialGameState([
      { uid: 'a', name: 'Ann', aiDifficulty: 'expert' }, { uid: 'b', name: 'Bob', aiDifficulty: 'medium' },
    ], { houseRules: [id] });
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) state = playAiStep(state);
    expect(state.gameEnded).toBe(true);
  });
});
