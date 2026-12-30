import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn(), changedParts: vi.fn(), roomRef: vi.fn() }));

import { hideDecks, playAiStep, weighBid } from './ai/aiPlayer';
import { reasonsFor, reasonText } from './ai/advice';
import { evaluate } from './ai/worth';
import { buildInitialGameState, buildSoloGameState, type GameState } from './contexts/GameStateContext';
import { calculateFinalScores, scorePlayer } from './scoring';
import { SECRET_QUESTS, SECRET_QUEST_VP, SHORT_SECRET_QUESTS, secretQuestOf, secretQuestProgress } from './secretQuests';
import { asShared } from './services/soloShare';

const seats = ['a', 'b', 'c', 'd', 'e', 'f'].map(uid => ({ uid, name: uid, aiDifficulty: 'medium' as const }));
const newGame = (players = 2) => buildInitialGameState(seats.slice(0, players), { houseRules: ['secretQuests'] });
// Ann has met her quest, and Bob is far from his.
const withQuests = (gold = 10): GameState => {
  const state = newGame();
  state.players[0].secretQuest = 'dragon-hoard';
  state.players[0].resources.gold = gold;
  state.players[1].secretQuest = 'relic-hunter';
  return state;
};

describe('secret quests', () => {
  it('are only dealt with the house rule, and never the same one twice', () => {
    expect(buildInitialGameState(seats).players.some(player => 'secretQuest' in player)).toBe(false);
    const quests = newGame(6).players.map(player => secretQuestOf(player)!);
    expect(new Set(quests.map(({ id }) => id)).size).toBe(6);
  });

  it('have ids and titles of their own, and none is met at the start', () => {
    expect(new Set(SECRET_QUESTS.map(({ id }) => id)).size).toBe(SECRET_QUESTS.length);
    expect(new Set(SECRET_QUESTS.map(({ title }) => title)).size).toBe(SECRET_QUESTS.length);
    const [player] = newGame().players;
    SECRET_QUESTS.forEach(quest => expect(quest.count(player), quest.id).toBeLessThan(quest.goal));
  });

  it('ask for less in a short game', () => {
    const quick = buildInitialGameState(seats.slice(0, 4), { houseRules: ['quickGame', 'secretQuests'] });
    quick.players.forEach(player => expect(SHORT_SECRET_QUESTS).toContain(secretQuestOf(player)));
    SHORT_SECRET_QUESTS.forEach((quest, index) => expect(quest.goal).toBeLessThanOrEqual(SECRET_QUESTS[index].goal));
  });

  it('pay at the end, and can decide who wins', () => {
    const state = withQuests();
    state.players[1].resources.gold = 15;
    const [first, second] = calculateFinalScores(state);
    expect(first).toMatchObject({ rank: 1, player: { id: 'a' }, score: { secretQuest: SECRET_QUEST_VP, total: 20 } });
    expect(second.score).toMatchObject({ secretQuest: 0, total: 15 });
  });

  it('stay out of the points that everyone sees during the game', () => {
    const { players } = withQuests();
    expect(scorePlayer(players[0], players)).toMatchObject({ secretQuest: 0, total: 10 });
  });

  it('are hidden from the AI players who plan against them', () => {
    const state = withQuests();
    expect(hideDecks(state).players.map(({ secretQuest }) => secretQuest)).toEqual(['dragon-hoard', undefined]);
    const wizard = state.wizardsOnOffer[0];
    state.duel = { wizardId: wizard.id, starterId: 'a', leaderId: 'a', bidderId: 'b', highestBid: 1, bids: { a: 1 }, passedIds: [] } as unknown as GameState['duel'];
    expect(weighBid(state, 'advanced')!.view.players.map(({ secretQuest }) => secretQuest)).toEqual([undefined, 'relic-hunter']);
    // Hiding leaves the game itself alone.
    expect(state.players[0].secretQuest).toBe('dragon-hoard');
  });

  it('are hidden from friends who watch, until the game is over', () => {
    const state = withQuests();
    expect(asShared(state, 'me').players.some(player => 'secretQuest' in player)).toBe(false);
    expect(asShared({ ...state, gameEnded: true }, 'me').players[0].secretQuest).toBe('dragon-hoard');
  });

  it('matter to the AI players who have them', () => {
    const met = withQuests();
    const unmet = withQuests(9);
    // One more gold is worth 1 VP by itself.
    expect(evaluate(met, 0) - evaluate(unmet, 0)).toBeCloseTo(1 + SECRET_QUEST_VP);
    expect(reasonsFor(met, unmet, 1).map(reasonText)).toContain('Completes your secret quest.');
  });

  it('can be played to the end', () => {
    let state = buildSoloGameState('Me', [{ name: 'One', difficulty: 'advanced' }, { name: 'Two', difficulty: 'medium' }], undefined, { houseRules: ['secretQuests'], roundLimit: 8 });
    const dealt = state.players.map(({ secretQuest }) => secretQuest);
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) state = playAiStep(state, Math.random, 'medium');
    expect(state.gameEnded).toBe(true);
    expect(state.players.map(({ secretQuest }) => secretQuest)).toEqual(dealt);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    calculateFinalScores(state).forEach(({ player, score }) =>
      expect(score.secretQuest).toBe(secretQuestProgress(player) >= 1 ? SECRET_QUEST_VP : 0));
  });
});
