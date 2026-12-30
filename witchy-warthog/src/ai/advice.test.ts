import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { applyPlayerAction, buildInitialGameState, turnIsDone, type GameState } from '../contexts/GameStateContext';
import { noReagents } from '../cardLists/reagents';
import { withSeed } from '../random';
import { adviseAnswer, adviseBid, adviseDungeon, adviseSpell, adviseTurn, moveText, nextMove, rateAnswer, rateMove, reasonsFor, reasonText, weighTurn } from './advice';
import { listLegalActions, playAiStep } from './aiPlayer';

const game = (seed: string, people = 1) => withSeed(seed, () => buildInitialGameState([
  { uid: 'me', name: 'Me', ...(people ? {} : { aiDifficulty: 'medium' as const }) },
  { uid: 'ai', name: 'AI', aiDifficulty: 'medium' },
]));

const openTurns = (seed: string) => withSeed(seed, () => {
  const turns: GameState[] = [];
  let state = game(seed, 0);
  while (!state.gameEnded) {
    if (!state.duel && !turnIsDone(state)) turns.push(state);
    state = playAiStep(state);
  }
  return turns;
});

describe('expert advice', () => {
  it('gives a move that is possible, and never rates another one much higher', () => {
    openTurns('advice').filter((_, index) => index % 5 === 0).forEach(state => {
      const weighed = weighTurn(state);
      const advice = adviseTurn(state, weighed)!;
      expect(applyPlayerAction(state, state.players[state.currentPlayerIndex].id, advice.move.action, advice.move.payload).result.ok).toBe(true);
      expect(moveText(state, advice.move)).not.toContain('something else');
      const rated = rateMove(state, advice.move, weighed)!;
      expect(rated.worth).toBeCloseTo(advice.worth, 5);
      nextMove(advice.after, weighed);
    });
  });

  it('thinks like an expert for a person too', () => {
    const state = game('person');
    const asExpert = { ...state, players: state.players.map(player => (player.id === 'me' ? { ...player, aiDifficulty: 'expert' as const } : player)) };
    expect(adviseTurn(state)!.worth).toBe(adviseTurn(asExpert)!.worth);
  });

  it('changes nothing and does not look at face-down cards', () => {
    const state = game('hidden');
    const before = JSON.stringify(state);
    const advice = adviseTurn(state);
    expect(JSON.stringify(state)).toBe(before);
    const reversed = { ...state, spellDeck: [...state.spellDeck].reverse(), wizardDeck: [...state.wizardDeck].reverse(), dungeonDeck: [...state.dungeonDeck].reverse() };
    expect(adviseTurn(reversed)).toEqual(advice);
  });

  it('leaves the shared luck alone', () => {
    const next = (advise: boolean) => withSeed('luck', () => {
      const state = game('luck');
      if (advise) { adviseTurn(state); }
      return Math.floor(1e9 * withSeed('x', () => 0.5)) + JSON.stringify(applyPlayerAction(state, 'me', 'gatherResources', { cardId: state.players[0].resourceCards[0].id }).nextState.resourceDeck).length;
    });
    expect(next(true)).toBe(next(false));
  });

  it('says why building a tower beside a lone wizard is good', () => {
    const state = game('pair');
    const [me] = state.players;
    me.wizards.push({ ...state.wizardsOnOffer[0], id: 'mine', power: state.towersOnOffer[0].power });
    me.resources.gold = state.towersOnOffer[0].cost;
    const weighed = weighTurn(state);
    const build = rateMove(state, { action: 'createTower', payload: { towerId: state.towersOnOffer[0].id, paymentMethod: 'gold' } }, weighed)!;
    const gather = rateMove(state, listLegalActions(state)[0], weighed)!;
    const [reason] = reasonsFor(build.after, gather.after, weighed.turnsLeft - 1);
    expect(reason).toMatchObject({ kind: 'score', from: 'pairs' });
    expect(reasonText(reason)).toContain('pairs');
  });

  it('weighs casting against waiting', () => {
    const state = game('cast');
    const spell = { ...state.spellsOnOffer[0], cost: noReagents(), effect: 'manaGarden', duration: 'ongoing' as const, isCast: false };
    state.players[0].spells.push(spell);
    state.prompts = [{ kind: 'cast', many: false }];
    const answers = adviseAnswer(state);
    expect(answers[0].payload.choiceId).toBe(spell.id);
    expect(rateAnswer(state, { choiceId: 'skip' }, answers)!).toBeLessThan(rateAnswer(state, { choiceId: spell.id }, answers)!);
  });

  it('knows when to leave the dungeon, what to keep and how high to bid', () => {
    const state = game('rest');
    expect(adviseDungeon(state)).toBeGreaterThan(0);
    state.players[0].dungeonHits = 1;
    state.players[0].dungeonDrawnThisExpedition = Array.from({ length: 9 }, (_, index) => ({ id: `${index}`, type: 'treasure', description: '', image: '', value: 9 }));
    expect(adviseDungeon(state)).toBeLessThan(0);
    // Gold for blocked monsters is at risk too.
    state.players[0].spells.push({ ...state.spellsOnOffer[0], effect: 'blockGoblin', duration: 'ongoing' as const, isCast: true });
    state.players[0].dungeonDrawnThisExpedition = Array.from({ length: 15 }, (_, index) => ({ id: `${index}`, type: 'monster', monsterKind: 'Goblinoid', description: '', image: '', hits: 0, bounty: 1 }));
    expect(adviseDungeon(state)).toBeLessThan(0);
    expect(adviseSpell(state)).toHaveLength(4);
    state.duel = { wizardId: state.wizardsOnOffer[0].id, starterId: 'ai', bidderId: 'me', leaderId: 'ai', highestBid: 1, passedIds: [], bids: { ai: 1 } } as unknown as GameState['duel'];
    const bid = adviseBid(state)!;
    expect(bid.gainAt(bid.limit + 1)).toBeLessThanOrEqual(0);
  });
});
