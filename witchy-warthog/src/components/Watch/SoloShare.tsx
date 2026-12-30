import React, { useEffect, useRef, useState } from 'react';
import { isSoloGame, useGameState, type GameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { asShared, hideSoloGame, openSoloRoom, setSharedSolo, showSoloGame, soloCode } from '../../services/soloShare';
import { useWatchers } from './useWatchers';

const RETRY_MS = 15 * 1000;
// AI players can make several moves in a moment.
const SEND_EVERY_MS = 700;

// Opens a game against AI players to friends, and shows it to them while any of them watches. Draws nothing.
const SoloShare: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const user = useAuthUser();
  const uid = user?.uid ?? null;
  const code = uid && !activeRoomCode && viewerPlayerId && isSoloGame(gameState) ? soloCode(gameState, uid) : null;
  const [openCode, setOpenCode] = useState<string | null>(null);
  const isWatched = useWatchers(openCode).some(({ isHere }) => isHere);
  const latest = useRef(gameState);
  latest.current = gameState;
  // What the watchers have, or null when they need the whole game.
  const sent = useRef<GameState | null>(null);
  const sentAt = useRef(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!code || !uid) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => openSoloRoom(code, uid, latest.current.players.find(({ aiDifficulty }) => !aiDifficulty)?.displayName ?? '')
      .then(() => { if (!stopped) setOpenCode(code); })
      .catch(() => { if (!stopped) timer = setTimeout(open, RETRY_MS); });
    open();
    return () => {
      stopped = true;
      clearTimeout(timer);
      setOpenCode(null);
    };
  }, [code, uid]);

  useEffect(() => {
    if (!openCode || !uid) return;
    setSharedSolo({ code: openCode, uid, isWatched });
    return () => setSharedSolo(null);
  }, [openCode, uid, isWatched]);

  useEffect(() => {
    if (!openCode || !isWatched) return;
    sent.current = null;
    // Otherwise the next one to watch would see this moment first.
    return () => { hideSoloGame(openCode).catch(() => {}); };
  }, [openCode, isWatched]);

  useEffect(() => {
    if (!openCode || !isWatched || !uid) return;
    const timer = setTimeout(() => {
      sentAt.current = Date.now();
      const before = sent.current;
      const after = asShared(gameState, uid);
      sent.current = after;
      showSoloGame(openCode, before, after).catch(() => {
        sent.current = null;
        setTimeout(() => setAttempt(count => count + 1), RETRY_MS);
      });
    }, Math.max(0, sentAt.current + SEND_EVERY_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [openCode, isWatched, uid, gameState, attempt]);

  return null;
};

export default SoloShare;
