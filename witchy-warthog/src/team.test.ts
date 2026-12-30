import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { playAiStep, playerToMove } from './ai/aiPlayer';
import { allSpells } from './cardLists/spells';
import { applyPlayerAction, buildInitialGameState, endTurnState, isSoloGame, type GameState } from './contexts/GameStateContext';
import { earnedBadges } from './profile/rewards';
import { applyResult, emptyStats, resultForPlayer } from './profile/stats';
import type { HouseRuleId } from './houseRules';
import { calculateFinalScores, isTeamAhead, pointsOf, sidePoints } from './scoring';
import { askForStart, promptFor } from './spellEffects';
import { QUEEN_ID, QUEEN_MOODS, actionsPerTurn, isQueen, type QueenMood } from './team';
import { winnersLine } from './winners';

const teamGame = (friends = 2, queen: QueenMood = 'grumpy') =>
  buildInitialGameState(Array.from({ length: friends }, (_, index) => ({ uid: `p${index}`, name: `Kingdom ${index}`, displayName: `Friend ${index}` })), { queen });

const withGold = (state: GameState, gold: Record<string, number>): GameState => ({
  ...state, players: state.players.map(player => ({ ...player, resources: { ...player.resources, gold: gold[player.id] ?? 0 } })),
});

describe('team games', () => {
  it('seats the Queen last and stays an online game', () => {
    const state = teamGame(3);
    expect(state.players.map(({ id }) => id)).toEqual(['p0', 'p1', 'p2', QUEEN_ID]);
    expect(isSoloGame(state)).toBe(false);
  });

  it('gives the Queen more actions against more friends', () => {
    [[2, 2], [3, 2], [4, 3]].forEach(([friends, actions]) => {
      const before = { ...teamGame(friends), currentPlayerIndex: friends - 1, hasActed: true };
      const hers = endTurnState(before);
      expect(hers.players[hers.currentPlayerIndex].id).toBe(QUEEN_ID);
      expect(1 + hers.bonusActions!).toBe(actions);
      expect(endTurnState({ ...hers, hasActed: true, bonusActions: 0 }).bonusActions).toBe(0);
    });
  });

  it('is won by the points of all friends together, and a tie goes to them', () => {
    const over = { ...teamGame(), gameEnded: true };
    const rankOf = (state: GameState, id: string) => calculateFinalScores(state).find(({ player }) => player.id === id)!.rank;
    const base = sidePoints(withGold(over, {}));
    const tie = withGold(over, { p0: 10, p1: 20, [QUEEN_ID]: 30 + base.team - base.queen });
    expect(isTeamAhead(sidePoints(tie))).toBe(true);
    expect([rankOf(tie, 'p0'), rankOf(tie, 'p1'), rankOf(tie, QUEEN_ID)]).toEqual([1, 1, 2]);
    expect(winnersLine(tie)).toBe('Friend 1 and Friend 0 beat Queen Glitterhoof!');
    const lost = withGold(over, { p0: 10, p1: 20, [QUEEN_ID]: 60 });
    expect([rankOf(lost, 'p0'), rankOf(lost, 'p1'), rankOf(lost, QUEEN_ID)]).toEqual([2, 2, 1]);
    expect(winnersLine(lost)).toBe('Queen Glitterhoof keeps the hat!');
  });

  it('counts as an online game in stats and earns a badge when won', () => {
    const won = withGold({ ...teamGame(), gameEnded: true }, { p0: 50 });
    const result = resultForPlayer(won, 'p0', 'ROOM01')!;
    expect(result).toMatchObject({ mode: 'online', rank: 1, playerCount: 2, hardestAi: null, queen: 'grumpy' });
    const stats = applyResult(emptyStats(), result);
    expect(stats.queens).toEqual({ grumpy: 1 });
    expect(earnedBadges(stats).map(({ id }) => id)).toContain('queen');
    const lost = resultForPlayer(withGold(won, { [QUEEN_ID]: 90 }), 'p0', 'ROOM01')!;
    expect(earnedBadges(applyResult(emptyStats(), lost)).map(({ id }) => id)).not.toContain('queen');
  });

  it('lets a friend give something once a turn, before their action', () => {
    const start = teamGame();
    start.players[0].resources.eyeOfNewt = 4;
    const give = (state: GameState, payload: object) => applyPlayerAction(state, 'p0', 'giveToFriend', { toId: 'p1', ...payload });
    expect(give(start, { reagents: { eyeOfNewt: 4 } }).result.ok).toBe(false);
    expect(give(start, { mana: 6 }).result.ok).toBe(false);
    expect(give(start, { mana: -1 }).result.ok).toBe(false);
    expect(give(start, {}).result.ok).toBe(false);
    expect(give(start, { toId: QUEEN_ID, mana: 1 }).result.ok).toBe(false);
    const { nextState, result } = give(start, { reagents: { eyeOfNewt: 3 }, mana: 5 });
    expect(result.ok).toBe(true);
    expect(nextState.players[0].resources).toMatchObject({ eyeOfNewt: 1, mana: start.players[0].resources.mana - 5 });
    expect(nextState.players[1].resources).toMatchObject({ eyeOfNewt: 3, mana: start.players[1].resources.mana + 5 });
    expect(nextState.hasActed).toBe(false);
    expect(give(nextState, { mana: 1 }).result.ok).toBe(false);
    // The friend sees it until the end of their own turn.
    const theirs = endTurnState({ ...nextState, hasActed: true });
    expect(theirs.gifts).toHaveLength(1);
    expect(endTurnState({ ...theirs, hasActed: true }).gifts).toHaveLength(0);
    expect(give({ ...start, hasActed: true }, { mana: 1 }).result.ok).toBe(false);
  });

  it('has no gifts in games between rivals', () => {
    const state = buildInitialGameState([{ uid: 'p0', name: 'A' }, { uid: 'p1', name: 'B' }]);
    expect(applyPlayerAction(state, 'p0', 'giveToFriend', { toId: 'p1', mana: 1 }).result.ok).toBe(false);
  });

  it('never asks friends to bid against each other', () => {
    const start = teamGame(3);
    const wizardId = start.wizardsOnOffer[0].id;
    const opened = applyPlayerAction(start, 'p0', 'recruitWizard', { wizardId, bidAmount: 2 }).nextState;
    expect(opened.duel?.bidderId).toBe(QUEEN_ID);
    const outbid = applyPlayerAction(opened, QUEEN_ID, 'bidInDuel', { bidAmount: 3 }).nextState;
    expect(outbid.duel?.bidderId).toBe('p0');
    const passed = applyPlayerAction(outbid, 'p0', 'passDuel').nextState;
    expect(passed.duel?.bidderId).toBe('p1');
    const answered = applyPlayerAction(passed, 'p1', 'bidInDuel', { bidAmount: 5 }).nextState;
    expect(answered.duel?.bidderId).toBe(QUEEN_ID);
    const won = applyPlayerAction(answered, QUEEN_ID, 'passDuel').nextState;
    expect(won.duel).toBeNull();
    expect(won.players[1].wizards.map(({ id }) => id)).toEqual([wizardId]);
  });

  it('aims harmful spells at the Queen only', () => {
    const state = teamGame(3);
    const drain = allSpells.find(({ effect }) => effect === 'manaDrain')!;
    const [player] = state.players;
    player.spells = [{ ...drain, isCast: false }];
    Object.entries(drain.cost).forEach(([reagent, amount]) => { (player.resources as any)[reagent] = amount; });
    const asking = applyPlayerAction({ ...state, prompts: [{ kind: 'cast', many: false }] }, 'p0', 'choose', { choiceId: drain.id }).nextState;
    expect(promptFor(asking)?.choices.map(({ id }) => id)).toEqual([QUEEN_ID]);
  });

  it.each(QUEEN_MOODS.flatMap(({ id }) => [2, 3, 4].map(friends => [id, friends] as const)))('can be played to the end with a %s Queen and %i friends', (mood, friends) => {
    let state = askForStart(teamGame(friends, mood));
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) {
      const next = playAiStep(state, Math.random, playerToMove(state).aiDifficulty ? undefined : 'medium');
      expect(next).not.toBe(state);
      // Firestore refuses undefined values.
      expect(JSON.stringify(next, (_, value) => (value === undefined ? 'undefined!' : value))).not.toContain('undefined!');
      state = next;
    }
    expect(state.gameEnded).toBe(true);
    expect(new Set(calculateFinalScores(state).map(({ rank }) => rank))).toEqual(new Set([1, 2]));
  }, 30000);

  it('goes on for fewer rounds as a quick game, with a busier Queen', () => {
    const seats = (count: number) => Array.from({ length: count }, (_, i) => ({ uid: `p${i}`, name: `Friend ${i}` }));
    const rounds = (houseRules: HouseRuleId[]) => buildInitialGameState(seats(3), { queen: 'grumpy', houseRules }).roundLimit;
    expect([rounds([]), rounds(['shortGame']), rounds(['quickGame'])]).toEqual([15, 12, 7]);
    const actions = (count: number) => {
      const state = buildInitialGameState(seats(count), { queen: 'grumpy', houseRules: ['quickGame'] });
      return actionsPerTurn(state, state.players.find(isQueen)!);
    };
    expect([2, 3, 4].map(actions)).toEqual([2, 3, 4]);
  });

  it('counts secret quests for the side of their owner, once the game is over', () => {
    const state = buildInitialGameState([{ uid: 'a', name: 'A' }, { uid: 'b', name: 'B' }], { queen: 'sleepy', houseRules: ['secretQuests'] });
    state.players[0].secretQuest = 'deep-well';
    state.players[0].resources.mana = 60;
    state.players[1].secretQuest = 'dragon-hoard';
    state.players[2].secretQuest = 'dragon-hoard';
    expect(pointsOf(calculateFinalScores(state)).team - sidePoints(state).team).toBe(10);
    expect(pointsOf(calculateFinalScores(state)).queen).toBe(sidePoints(state).queen);
  });
});
