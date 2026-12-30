import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { adviseAnswer, adviseDungeon, adviseSpell } from '../ai/advice';
import { chooseAiAction, chooseAiBid, chooseStart, playAiStep, playerToMove } from '../ai/aiPlayer';
import type { AiDifficulty } from '../ai/difficulty';
import {
  SOLO_PLAYER_ID, applyPlayerAction, buildSoloGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState, turnIsDone, type GameState,
} from '../contexts/GameStateContext';
import { withSeed } from '../random';
import { calculateFinalScores } from '../scoring';
import { isInDungeon, isPickingStart, promptFor } from '../spellEffects';
import { decidingStep, stepsOf } from './course';
import { packState, unpackState } from './pack';
import { recordDecision, recordState } from './recorder';
import { keyTurns, reviewStep } from './review';
import type { SavedReplay } from './store';

// Plays the person's seat through the same moves that the board makes, and records it.
const playGame = (level: AiDifficulty, seed: string) => withSeed(seed, () => {
  let state = buildSoloGameState('The Emerald Enclave', [{ name: 'Count Nocturne', difficulty: 'medium' }], 'Bonk', { roundLimit: 14 });
  const replay: SavedReplay = { id: 'solo-1', viewerId: SOLO_PLAYER_ID, cards: [], turns: {} };
  const go = (next: GameState, action: string, payload: Record<string, unknown>, message = '') => {
    recordDecision(replay, state, { action, payload, message });
    state = next;
  };
  const act = (action: string, payload: Record<string, unknown>) => {
    const { nextState, result } = applyPlayerAction(state, SOLO_PLAYER_ID, action, payload);
    expect(result.ok).toBe(true);
    go(nextState, action, payload, result.message);
  };
  recordState(replay, state);
  while (!state.gameEnded) {
    if (playerToMove(state).id !== SOLO_PLAYER_ID) state = playAiStep(state);
    else if (isPickingStart(state)) act('choose', { reagents: chooseStart(state, level) });
    else if (state.duel) {
      const bidAmount = chooseAiBid(state, level);
      if (bidAmount === null) act('passDuel', {}); else act('bidInDuel', { bidAmount });
    } else if (state.pendingResearch) act('keepResearchedSpell', { spellId: adviseSpell(state)[0].spell.id });
    else if (isInDungeon(state)) {
      const isFirst = state.players[state.currentPlayerIndex].dungeonDrawnThisExpedition.length === 0;
      if (isFirst || adviseDungeon(state) > 0) go(drawDungeonCardState(state, SOLO_PLAYER_ID).nextState, 'drawDungeonCard', {});
      else go(endDungeonExpeditionState(state, SOLO_PLAYER_ID), 'endDungeonExpedition', {});
    } else if (promptFor(state)) act('choose', adviseAnswer(state)[0].payload);
    else if (turnIsDone(state)) state = endTurnState(state);
    else { const { action, payload } = chooseAiAction(state, level); act(action, payload); }
    recordState(replay, state);
  }
  return { replay, end: state };
});

const reviewsOf = (replay: SavedReplay) => {
  const steps = stepsOf(replay);
  return steps.map((_, index) => reviewStep(steps, index)).filter(({ lesson }) => lesson);
};

describe('game replay', () => {
  it('saves a game small and brings it back the same', () => {
    const state = buildSoloGameState('The Emerald Enclave', [{ name: 'Count Nocturne', difficulty: 'expert' }], '#1 {$:2}');
    const cards: string[] = [];
    const packed = packState(state, cards);
    expect(packed.length).toBeLessThan(JSON.stringify(state).length / 5);
    expect(unpackState(packed, cards)).toEqual(JSON.parse(JSON.stringify(state)));
    const { length } = cards;
    packState(state, cards);
    expect(cards).toHaveLength(length);
  });

  it('has a step for every turn, and ends with the final scores', () => {
    const { replay, end } = playGame('advanced', 'steps');
    const steps = stepsOf(replay);
    // The picks count as one step, then 14 rounds of 2 turns, then the end.
    expect(steps).toHaveLength(1 + 14 * 2 + 1);
    expect(steps.every(({ missing }) => missing === 0)).toBe(true);
    expect(steps.slice(1, -1).every(({ story }) => story.length > 0)).toBe(true);
    calculateFinalScores(end).forEach(({ player, score }) => expect(steps[steps.length - 1].points[player.id]).toBe(score.total));
    const deciding = decidingStep(steps);
    if (deciding) {
      const rival = end.players.find(({ id }) => id !== deciding.winnerId)!.id;
      steps.slice(deciding.index + 1).forEach(({ points }) => expect(points[deciding.winnerId]).toBeGreaterThan(points[rival]));
    }
  });

  it('says how many turns are missing', () => {
    const { replay } = playGame('advanced', 'gap');
    const keys = Object.keys(replay.turns).map(Number).sort((a, b) => a - b);
    delete replay.turns[keys[5]];
    delete replay.turns[keys[6]];
    expect(stepsOf(replay)[4].missing).toBe(2);
  });

  it('starts a turn over when the server turned a move down', () => {
    const state = { ...buildSoloGameState('The Emerald Enclave', [{ name: 'Count Nocturne', difficulty: 'expert' }]), prompts: [] };
    const replay: SavedReplay = { id: 'solo-1', viewerId: SOLO_PLAYER_ID, cards: [], turns: {} };
    recordState(replay, state);
    recordDecision(replay, state, { action: 'gatherResources', payload: {}, message: '' });
    recordState(replay, { ...state, hasActed: true });
    expect(Object.values(replay.turns)[0].decisions).toHaveLength(1);
    recordState(replay, state);
    expect(Object.values(replay.turns)[0].decisions).toHaveLength(0);
  });

  it('finds nothing to improve in the play of an expert', () => {
    const reviews = reviewsOf(playGame('expert', 'expert').replay);
    expect(reviews.length).toBeGreaterThan(5);
    expect(keyTurns(reviews)).toEqual([]);
  });

  it('finds the costly turns of a beginner', () => {
    const reviews = reviewsOf(playGame('beginner', 'beginner').replay);
    const keys = keyTurns(reviews);
    expect(keys.length).toBeGreaterThan(2);
    const least = Math.min(...keys.map(({ lesson }) => lesson!.loss));
    reviews.filter(review => !keys.includes(review)).forEach(({ lesson }) => expect(lesson!.loss).toBeLessThanOrEqual(least));
  });
});
