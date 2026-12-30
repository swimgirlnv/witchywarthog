import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { playAiStep, playerToMove } from './ai/aiPlayer';
import { adviseStep, type Step } from './ai/stepAdvice';
import {
  applyPlayerAction, buildSoloGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState, turnIsDone, type GameState,
} from './contexts/GameStateContext';
import { lessonFor } from './learning';
import { resultForPlayer } from './profile/stats';
import { withSeed } from './random';
import { calculateFinalScores } from './scoring';

// Does what learning mode says.
const follow = (state: GameState, step: Step): GameState => {
  const { id } = playerToMove(state);
  const act = (action: string, payload: object = {}) => {
    const { nextState, result } = applyPlayerAction(state, id, action, payload);
    expect(result.ok, `${action} ${JSON.stringify(payload)}: ${result.message}`).toBe(true);
    return nextState;
  };
  switch (step.kind) {
    case 'turn': return act(step.advice.move.action, step.advice.move.payload);
    case 'bid': return step.amount === null ? act('passDuel') : act('bidInDuel', { bidAmount: step.amount });
    case 'start': return act('choose', { reagents: step.reagents });
    case 'keepSpell': return act('keepResearchedSpell', { spellId: step.spellId });
    case 'dungeon': return step.draw ? drawDungeonCardState(state, id).nextState : endDungeonExpeditionState(state, id);
    case 'cast': return act('choose', step.spellIds.length === 0 ? { choiceId: 'skip' }
      : step.spellIds.length === 1 ? { choiceId: step.spellIds[0] } : { spellIds: step.spellIds });
    default: return act('choose', step.choiceId === undefined ? { reagents: step.reagents } : { choiceId: step.choiceId });
  }
};

const playThrough = (seed: string, rivals: number) => withSeed(seed, () => {
  const said: string[] = [];
  const kinds = new Set<string>();
  let state = buildSoloGameState('The Emerald Enclave', [
    { name: 'The Crimson Citadel', difficulty: 'medium' as const }, { name: 'The Azure Arcanum', difficulty: 'medium' as const },
  ].slice(0, rivals), undefined, { learning: true });
  for (let count = 0; count < 3000 && !state.gameEnded; count += 1) {
    if (playerToMove(state).aiDifficulty) { state = playAiStep(state); continue; }
    if (!state.duel && turnIsDone(state)) { state = endTurnState(state); continue; }
    const before = JSON.stringify(state);
    const step = adviseStep(state);
    expect(JSON.stringify(state)).toBe(before);
    expect(step, 'every open position has a next step').not.toBeNull();
    const lesson = lessonFor(state, step!);
    said.push(`${lesson.step} | ${lesson.why}`);
    kinds.add(step!.kind);
    [lesson.step, lesson.why].forEach(text => {
      expect(text).toMatch(/^[A-Z0-9+].*[.!]$/);
      expect(text).not.toMatch(/undefined|null|NaN| {2}| \./);
    });
    state = follow(state, step!);
  }
  return { state, said, kinds };
});

describe('learning mode', () => {
  it.each([['one', 1], ['two', 2], ['three', 1]])('can be followed from the first pick to the end, and wins (%s)', (seed, rivals) => {
    const { state, said, kinds } = playThrough(seed, rivals);
    if (process.env.SHOW) console.log([...said].join('\n'));
    expect(state.gameEnded).toBe(true);
    expect([...kinds]).toEqual(expect.arrayContaining(['start', 'turn', 'cast']));
    const [best] = calculateFinalScores(state);
    expect(best.player.aiDifficulty).toBeUndefined();
    // Counts as a game, but not as beating an AI player of that level.
    expect(resultForPlayer({ ...state, startedAt: 5 }, best.player.id, null)).toMatchObject({ mode: 'solo', rank: 1, hardestAi: null });
  }, 60000);
});
