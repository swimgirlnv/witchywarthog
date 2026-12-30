import { useEffect, useRef, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { NO_GLANCE, turnKey, type Glance } from '../../follow';
import { listenToGlance, sendGlance } from '../../services/glances';

// Each one is a write to the database, so someone flicking through the cards sends only where they stop.
const SEND_EVERY_MS = 1500;
const SETTLE_MS = 350;

// Shows the others what you are looking at during your turn in an online game.
export const useShareGlance = ({ action, cardId }: Glance) => {
  const { gameState, activeRoomCode, viewerPlayerId, isMyTurn } = useGameState();
  const turn = turnKey(gameState);
  const isSharing = Boolean(activeRoomCode) && viewerPlayerId !== null && isMyTurn && gameState.players.length > 1 && !gameState.gameEnded;
  const last = useRef({ text: '', at: 0, isRefused: false });

  useEffect(() => {
    if (!isSharing || last.current.isRefused) return;
    const text = [turn, action, cardId].join(' ');
    const isNews = action !== '' || last.current.text.startsWith(`${turn} `);
    if (text === last.current.text || !isNews) return;
    const wait = Math.max(SETTLE_MS, last.current.at + SEND_EVERY_MS - Date.now());
    const timer = setTimeout(() => {
      last.current = { ...last.current, text, at: Date.now() };
      sendGlance(activeRoomCode!, viewerPlayerId!, turn, { action, cardId }).catch(error => {
        if (error?.code === 'permission-denied') last.current.isRefused = true;
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [isSharing, turn, action, cardId, activeRoomCode, viewerPlayerId]);
};

// What the active player of an online game is looking at.
export const useRivalGlance = (): Glance => {
  const { gameState, activeRoomCode, viewerPlayerId, isMyTurn } = useGameState();
  const activeId = gameState.players[gameState.currentPlayerIndex].id;
  const isWatching = Boolean(activeRoomCode) && viewerPlayerId !== null && !isMyTurn && !gameState.gameEnded;
  const [seen, setSeen] = useState<{ uid: string; turn: string; glance: Glance } | null>(null);

  useEffect(() => {
    if (!isWatching) return;
    return listenToGlance(activeRoomCode!, activeId, (turn, glance) => setSeen({ uid: activeId, turn, glance }));
  }, [isWatching, activeRoomCode, activeId]);

  return isWatching && seen?.uid === activeId && seen.turn === turnKey(gameState) ? seen.glance : NO_GLANCE;
};
