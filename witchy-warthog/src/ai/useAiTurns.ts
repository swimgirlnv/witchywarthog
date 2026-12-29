import { useEffect } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { playAiTurn } from './aiPlayer';

// Long enough to read whose turn it is, short enough that five opponents don't drag.
const AI_TURN_DELAY_MS = 1200;

// Plays the computer players' turns while a solo game is on screen.
export const useAiTurns = () => {
  const { gameState, setGameState, activeRoomCode } = useGameState();
  const isAiTurn = !activeRoomCode && !gameState.gameEnded &&
    Boolean(gameState.players[gameState.currentPlayerIndex].aiDifficulty);

  useEffect(() => {
    if (!isAiTurn) return;
    const timer = setTimeout(() => setGameState(current => playAiTurn(current)), AI_TURN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isAiTurn, gameState.currentPlayerIndex, gameState.turnNumber, setGameState]);
};
