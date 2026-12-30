import { useEffect, useRef, useState } from 'react';
import { useGameState } from '../contexts/GameStateContext';
import { AWAY_SECONDS, listenToPresence } from '../services/presence';
import { playerToMove } from './aiPlayer';
import { moveKey, standInFor, wasPlayedFor } from './standIn';

// People can be looking at something else while they wait, so they get a moment once it is their move.
const FIRST_WAIT_MS = 30 * 1000;
// After that the game doesn't wait for them again until they are back.
const NEXT_WAIT_MS = 2 * 1000;
// The players' browsers take over one after another, so that they don't all send the same move.
const STAGGER_MS = 1500;
const RETRY_MS = 5 * 1000;
// A little longer than the server's own limit.
const AWAY_MS = (AWAY_SECONDS + 2) * 1000;

// Lets an AI player move for a person who left an online game, for as long as they are away.
// Every other player's browser does this, so the game goes on while at least one person is there.
export const useStandIn = (): 'away' | 'playing' | null => {
  const { gameState, activeRoomCode, viewerPlayerId, hasUnsavedMoves, playForOther, isPaused } = useGameState();
  const { players, gameEnded } = gameState;
  const mover = playerToMove(gameState);
  const watchedId = !isPaused && activeRoomCode && viewerPlayerId && !gameEnded && mover.id !== viewerPlayerId && !mover.aiDifficulty ? mover.id : null;
  const [awayId, setAwayId] = useState<string | null>(null);
  const [playingFor, setPlayingFor] = useState<string | null>(null);
  // Those who have been away since an AI player first moved for them.
  const goneIds = useRef(new Set<string>());

  useEffect(() => {
    setAwayId(null);
    if (!activeRoomCode || !watchedId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    const stopListening = listenToPresence(activeRoomCode, watchedId, (seenAt, hasLeft) => {
      clearTimeout(timer);
      if (hasLeft) {
        goneIds.current.add(watchedId);
        setAwayId(watchedId);
        return;
      }
      const silentFor = Date.now() - (seenAt ?? startedAt);
      if (silentFor < AWAY_MS) {
        goneIds.current.delete(watchedId);
        setAwayId(null);
      }
      timer = setTimeout(() => setAwayId(watchedId), Math.max(0, AWAY_MS - silentFor));
    });
    return () => {
      clearTimeout(timer);
      stopListening();
    };
  }, [activeRoomCode, watchedId]);

  const isAway = watchedId !== null && awayId === watchedId;
  const key = moveKey(gameState);
  const place = players.findIndex(player => player.id === viewerPlayerId) - players.indexOf(mover);
  const turnsAfter = (place + players.length) % players.length;
  const play = useRef(() => Promise.resolve());
  play.current = () => playForOther(state => standInFor(state, key));
  const isKnownToBeGone = useRef((): boolean => false);
  isKnownToBeGone.current = () => goneIds.current.has(mover.id) || wasPlayedFor(gameState);
  const moveStartedAt = useRef({ key, at: Date.now() });
  // Time spent in a pause doesn't count.
  if (isPaused || moveStartedAt.current.key !== key) moveStartedAt.current = { key, at: Date.now() };

  useEffect(() => {
    setPlayingFor(null);
    if (!isAway || !watchedId || hasUnsavedMoves) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tryToPlay = () => {
      goneIds.current.add(watchedId);
      setPlayingFor(watchedId);
      // The server refuses this if the person is back, or if someone else was quicker.
      play.current().catch(() => {}).finally(() => {
        if (!stopped) timer = setTimeout(tryToPlay, RETRY_MS);
      });
    };
    const wait = isKnownToBeGone.current() ? NEXT_WAIT_MS : FIRST_WAIT_MS;
    const waited = Date.now() - moveStartedAt.current.at;
    timer = setTimeout(tryToPlay, Math.max(NEXT_WAIT_MS, wait - waited) + (turnsAfter - 1) * STAGGER_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isAway, watchedId, key, hasUnsavedMoves, turnsAfter]);

  if (!isAway) return null;
  return playingFor === watchedId ? 'playing' : 'away';
};
