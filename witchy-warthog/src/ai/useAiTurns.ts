import { useEffect } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { playAiStep, playerToMove } from './aiPlayer';

// Long enough to read whose turn it is, short enough that five opponents don't drag.
const AI_TURN_DELAY_MS = 1200;
const AI_BID_DELAY_MS = 900;
// Once the human is out of a duel, the rest of it goes faster.
const AI_BID_DELAY_WATCHING_MS = 350;

// Plays the computer players' turns and bids while a solo game is on screen.
export const useAiTurns = () => {
  const { gameState, setGameState, activeRoomCode, isPaused } = useGameState();
  const isAiMove = !isPaused && !activeRoomCode && !gameState.gameEnded && Boolean(playerToMove(gameState).aiDifficulty);

  useEffect(() => {
    if (!isAiMove) return;
    const { duel, players } = gameState;
    const humanIsBidding = players.some(player => !player.aiDifficulty && !duel?.passedIds.includes(player.id));
    const bidDelay = humanIsBidding ? AI_BID_DELAY_MS : AI_BID_DELAY_WATCHING_MS;
    const timer = setTimeout(() => setGameState(current => playAiStep(current)), duel ? bidDelay : AI_TURN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isAiMove, gameState, setGameState]);
};
