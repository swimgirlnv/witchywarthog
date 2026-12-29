import { useEffect } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { playAiStep, playerToMove } from './aiPlayer';

// Long enough to read whose turn it is, short enough that five opponents don't drag.
const AI_TURN_DELAY_MS = 1200;
const AI_BID_DELAY_MS = 900;

// Plays the computer players' turns and bids while a solo game is on screen.
export const useAiTurns = () => {
  const { gameState, setGameState, activeRoomCode } = useGameState();
  const isAiMove = !activeRoomCode && !gameState.gameEnded && Boolean(playerToMove(gameState).aiDifficulty);

  useEffect(() => {
    if (!isAiMove) return;
    const timer = setTimeout(() => setGameState(current => playAiStep(current)), gameState.duel ? AI_BID_DELAY_MS : AI_TURN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isAiMove, gameState, setGameState]);
};
