import { useEffect, useRef } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { playAiStep, playerToMove } from './aiPlayer';
import { playFirstGameStep } from '../firstGame/firstGame';
import { readingTime, type RivalTalk } from './useRivalTalk';

// Long enough to read whose turn it is, short enough that five opponents don't drag.
const AI_TURN_DELAY_MS = 1200;
const AI_BID_DELAY_MS = 900;
// Once the human is out of a duel, the rest of it goes faster.
const AI_BID_DELAY_WATCHING_MS = 350;
const SKIP_DELAY_MS = 150;

// Plays the computer players' turns and bids while a solo game is on screen. A line that a rival says gets the time
// it takes to read it, unless the player skips it. Returns whether the game is waiting for that.
export const useAiTurns = ({ last, isFresh, isSkipped }: RivalTalk, isReadingBack: boolean) => {
  const { gameState, setGameState, activeRoomCode, isPaused } = useGameState();
  const isAiMove = !isPaused && !activeRoomCode && !gameState.gameEnded && Boolean(playerToMove(gameState).aiDifficulty);

  const { duel, players } = gameState;
  // A line in a duel stays up until the duel ends, so only a bid that may end it has to wait.
  const mayEndDuel = Boolean(duel) && players.length - (duel?.passedIds.length ?? 0) <= 2;
  const isHeld = isAiMove && !isSkipped && Boolean(last) && (duel ? last?.wizardId === duel.wizardId && mayEndDuel : isFresh);

  const saidAt = useRef({ id: 0, time: 0 });
  useEffect(() => {
    if (last && saidAt.current.id !== last.id) saidAt.current = { id: last.id, time: Date.now() };
  }, [last]);

  useEffect(() => {
    if (!isAiMove || isReadingBack) return;
    const humanIsBidding = players.some(player => !player.aiDifficulty && !duel?.passedIds.includes(player.id));
    const bidDelay = humanIsBidding ? AI_BID_DELAY_MS : AI_BID_DELAY_WATCHING_MS;
    const pace = duel ? bidDelay : AI_TURN_DELAY_MS;
    const unread = isHeld && last ? saidAt.current.time + readingTime(last.line) - Date.now() : 0;
    const delay = isFresh && isSkipped ? SKIP_DELAY_MS : Math.max(pace, unread);
    const timer = setTimeout(() => setGameState(current => (current.isFirstGame ? playFirstGameStep(current) : playAiStep(current))), delay);
    return () => clearTimeout(timer);
  }, [isAiMove, isReadingBack, gameState, duel, players, isHeld, last, isFresh, isSkipped, setGameState]);

  return isHeld;
};
