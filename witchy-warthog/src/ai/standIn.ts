import type { GameState } from '../contexts/GameStateContext';
import type { AiDifficulty } from './difficulty';
import { isPickingStart } from '../spellEffects';
import { playAiStep, playerToMove } from './aiPlayer';

// Plays well enough not to spoil the game of the person whose seat it is.
const STAND_IN_LEVEL: AiDifficulty = 'advanced';

// Changes with every turn and every bid, so that nobody makes the same move twice.
export const moveKey = (state: GameState) =>
  [isPickingStart(state) ? 'start' : state.turnNumber, state.currentPlayerIndex, state.duel?.bidderId ?? '', state.duel?.highestBid ?? ''].join(' ');

// Plays the next step for a person who is away. Returns the same state if the game has moved on since then.
export const standInFor = (state: GameState, key: string): GameState =>
  (moveKey(state) === key ? playAiStep(state, Math.random, STAND_IN_LEVEL) : state);

// Whether that person's last turn was already played for them.
export const wasPlayedFor = (state: GameState) =>
  Boolean(state.aiMoves?.some(move => move.playerId === playerToMove(state).id));
