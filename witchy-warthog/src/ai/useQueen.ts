import { useEffect, useRef } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { friendsIn, isQueen, isTeamGame } from '../team';
import { playAiStep, playerToMove } from './aiPlayer';
import { moveKey } from './standIn';

const TURN_MS = 1500;
const BID_MS = 900;
// The players' browsers take over one after another, so that they don't all send the same move.
const STAGGER_MS = 2000;
const RETRY_MS = 5 * 1000;

// Plays Queen Glitterhoof in a team game. Every player's browser does this, so she goes on while anyone is there.
export const useQueen = () => {
  const { gameState, activeRoomCode, viewerPlayerId, hasUnsavedMoves, playForOther, isPaused } = useGameState();
  const isHers = !isPaused && !hasUnsavedMoves && activeRoomCode !== null && viewerPlayerId !== null && !gameState.gameEnded &&
    isTeamGame(gameState) && isQueen(playerToMove(gameState));
  const key = moveKey(gameState);
  const friends = friendsIn(gameState);
  // Whoever sits right before her has just played, so they are most likely still there.
  const place = friends.length - 1 - friends.findIndex(({ id }) => id === viewerPlayerId);
  const wait = (gameState.duel ? BID_MS : TURN_MS) + place * STAGGER_MS;
  const play = useRef(() => Promise.resolve());
  // The same state comes back if someone else was quicker, and then nothing is sent.
  play.current = () => playForOther(state => (moveKey(state) === key && isQueen(playerToMove(state)) ? playAiStep(state) : state));

  useEffect(() => {
    if (!isHers) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tryToPlay = () => {
      play.current().catch(() => {}).finally(() => {
        if (!stopped) timer = setTimeout(tryToPlay, RETRY_MS);
      });
    };
    timer = setTimeout(tryToPlay, wait);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isHers, key, wait]);
};
