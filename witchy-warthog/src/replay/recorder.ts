import type { GameState } from '../contexts/GameStateContext';
import { getAuth } from 'firebase/auth';
import { duelResultThisTurn } from '../duel';
import { turnCount } from '../progress';
import { resultForPlayer } from '../profile/stats';
import { packState } from './pack';
import { changeReplay, type ReplayInfo, type SavedDecision, type SavedReplay } from './store';

// Keeps the course of the player's own games, for the replay afterwards. Nothing here may ever get in the way of the game.

// The same id that a finished game has in the player's profile.
export const replayIdOf = (state: GameState, roomCode: string | null) => `${roomCode ?? 'solo'}-${state.startedAt}`;

const canRecord = (state: GameState, viewerId: string | null): viewerId is string =>
  Boolean(state.startedAt) && !state.isFirstGame && state.players.length > 1 && state.players.some(({ id }) => id === viewerId);

const infoOf = (state: GameState, roomCode: string | null, viewerId: string): ReplayInfo => ({
  id: replayIdOf(state, roomCode),
  ownerUid: getAuth().currentUser?.uid ?? null,
  savedAt: Date.now(),
  isFinished: state.gameEnded,
  hardestAi: resultForPlayer({ ...state, gameEnded: true, endedEarly: false }, viewerId, roomCode)?.hardestAi ?? null,
});

const ignore = (error: unknown) => console.warn('Could not record the game:', error);

// Nothing has happened in this turn yet.
const isUntouched = (state: GameState) =>
  !state.hasActed && !state.duel && !state.pendingResearch && !duelResultThisTurn(state) && !state.prompts?.some(({ kind }) => kind !== 'start');

let lastNoted = '';

// Call with every state of the game. Only the first one of each turn is kept, and the last one of the game.
export const noteState = (state: GameState, roomCode: string | null, viewerId: string | null) => {
  if (!canRecord(state, viewerId)) return;
  const turn = turnCount(state);
  const fresh = isUntouched(state);
  const moment = `${replayIdOf(state, roomCode)} ${state.gameEnded ? 'end' : `${turn} ${fresh}`}`;
  if (moment === lastNoted) return;
  lastNoted = moment;
  changeReplay(infoOf(state, roomCode, viewerId), viewerId, replay => recordState(replay, state)).catch(ignore);
};

export const recordState = (replay: SavedReplay, state: GameState) => {
  const turn = turnCount(state);
  if (state.gameEnded) replay.end = packState(state, replay.cards);
  // Back at the start of a turn means that the server turned a move down, or that this is the first look at it.
  else if (isUntouched(state) || !replay.turns[turn]) replay.turns[turn] = { start: packState(state, replay.cards), decisions: [] };
};

export const recordDecision = (replay: SavedReplay, before: GameState, decision: Omit<SavedDecision, 'state'>) => {
  const turn = turnCount(before);
  replay.turns[turn] ??= { start: packState(before, replay.cards), decisions: [] };
  replay.turns[turn].decisions.push({ ...decision, state: packState(before, replay.cards) });
};

// Call after a choice that went through, with the game as it was before.
export const noteDecision = (before: GameState, roomCode: string | null, viewerId: string | null, decision: Omit<SavedDecision, 'state'>) => {
  if (!canRecord(before, viewerId) || before.gameEnded) return;
  changeReplay(infoOf(before, roomCode, viewerId), viewerId, replay => recordDecision(replay, before, decision)).catch(ignore);
};
