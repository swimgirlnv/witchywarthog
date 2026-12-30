import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { noReagents } from '../cardLists/reagents';
import {
  applyPlayerAction, drawDungeonCardState, endDungeonExpeditionState, endTurnState, turnIsDone, type GameState,
} from '../contexts/GameStateContext';
import { resultForPlayer } from '../profile/stats';
import { calculateFinalScores } from '../scoring';
import { isInDungeon } from '../spellEffects';
import { buildFirstGame, LESSONS, playFirstGameStep } from './firstGame';

const cardIn = (round: number) => LESSONS[round].picks[0].key.replace('card-', '');

const act = (state: GameState, action: string, payload: object) => {
  const { nextState, result } = applyPlayerAction(state, state.players[0].id, action, payload);
  expect(result.ok, result.message).toBe(true);
  return nextState;
};

const endRound = (state: GameState) => {
  expect(turnIsDone(state)).toBe(true);
  return playFirstGameStep(endTurnState(state));
};

const moves: [string, () => object][] = [
  ['gatherResources', () => ({ cardId: cardIn(0), take: { ...noReagents(), toadstool: 2, horn: 1 } })],
  ['researchSpell', () => ({ spellId: cardIn(1), castNow: true })],
  ['summonFamiliar', () => ({ familiarId: cardIn(2), action: 'enterDungeon' })],
  ['convertResourcesToMana', () => ({ resource: 'horn', quantity: 2 })],
  ['recruitWizard', () => ({ wizardId: cardIn(4), bidAmount: 5 })],
];

describe('the guided first game', () => {
  it('can be played through as the warthog says, and is won', () => {
    let state = buildFirstGame('Dana');
    expect(LESSONS.map(({ action }) => action)).toEqual([...moves.map(([action]) => action), 'createTower']);

    moves.forEach(([action, payload], round) => {
      expect(state.turnNumber).toBe(round + 1);
      state = act(state, action, payload());
      if (isInDungeon(state)) {
        const { id } = state.players[0];
        for (let card = 0; card < 3; card += 1) state = drawDungeonCardState(state, id).nextState;
        expect(state.players[0].dungeonHits).toBe(1);
        state = endDungeonExpeditionState(state, id);
        expect(state.players[0].resources.gold).toBe(3);
        expect(state.players[0].resources.mana).toBe(0);
        // What the warthog says about the next two turns.
        expect(state.resources.horn).toBe(5);
      }
      state = endRound(state);
      if (action === 'convertResourcesToMana') expect(state.players[1].resources.mana).toBe(5);
    });

    expect(state.players[0].spells[0].isCast).toBe(true);
    // Nobody else can win the duel.
    expect(state.players[0].wizards).toHaveLength(1);
    expect(state.towersOnOffer).toHaveLength(1);
    state = endRound(act(state, 'createTower', { towerId: state.towersOnOffer[0].id, paymentMethod: 'gold' }));

    expect(state.gameEnded).toBe(true);
    const [winner] = calculateFinalScores(state);
    expect(winner.player.displayName).toBe('Dana');
    expect(winner.score.total).toBeGreaterThanOrEqual(16);
    expect(resultForPlayer(state, state.players[0].id, null)).toBeNull();
  });
});
