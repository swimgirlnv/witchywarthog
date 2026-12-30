import { useEffect, useRef, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { NO_GLANCE, turnKey, type Glance } from '../../follow';
import { useTable } from '../../services/soloShare';
import { listenToGlance, sendGlance } from '../../services/glances';

// Each one is a write to the database, so someone flicking through the cards sends only where they stop.
const SEND_EVERY_MS = 1500;
const SETTLE_MS = 350;

// Shows the others what you are looking at during your turn in an online game, or in a solo game that someone watches.
export const useShareGlance = ({ action, cardId }: Glance) => {
  const { gameState, viewerPlayerId, isMyTurn } = useGameState();
  const { code, uid, isWatched } = useTable();
  const turn = turnKey(gameState);
  const isSharing = isWatched && viewerPlayerId !== null && isMyTurn && gameState.players.length > 1 && !gameState.gameEnded;
  const last = useRef({ text: '', at: 0, isRefused: false });

  useEffect(() => {
    if (!isSharing || last.current.isRefused) return;
    const text = [turn, action, cardId].join(' ');
    // The first look of a visit is always sent, because one from before a reload may still show.
    const isNews = action !== '' || last.current.text === '' || last.current.text.startsWith(`${turn} `);
    if (text === last.current.text || !isNews) return;
    const wait = Math.max(SETTLE_MS, last.current.at + SEND_EVERY_MS - Date.now());
    const timer = setTimeout(() => {
      last.current = { ...last.current, text, at: Date.now() };
      sendGlance(code!, uid!, turn, { action, cardId }).catch(error => {
        if (error?.code === 'permission-denied') last.current.isRefused = true;
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [isSharing, turn, action, cardId, code, uid]);

  // Leaving the board closes the window too.
  const takeBack = useRef(() => {});
  takeBack.current = () => {
    const isOpen = last.current.text !== '' && last.current.text !== `${turn}  `;
    if (isSharing && isOpen && !last.current.isRefused) sendGlance(code!, uid!, turn, NO_GLANCE).catch(() => {});
  };
  useEffect(() => () => takeBack.current(), []);
};

// What the active player of an online game is looking at. Players who left can't say so themselves, so it stops once they are away.
export const useRivalGlance = (isAway: boolean): Glance => {
  const { gameState, activeRoomCode, viewerPlayerId, watcherUid, isMyTurn } = useGameState();
  const activeId = gameState.players[gameState.currentPlayerIndex].id;
  const isWatching = Boolean(activeRoomCode) && (viewerPlayerId !== null || watcherUid !== null) && !isMyTurn && !gameState.gameEnded;
  const [seen, setSeen] = useState<{ uid: string; turn: string; glance: Glance } | null>(null);

  useEffect(() => {
    if (!isWatching) return;
    return listenToGlance(activeRoomCode!, activeId, (turn, glance) => setSeen({ uid: activeId, turn, glance }));
  }, [isWatching, activeRoomCode, activeId]);

  return isWatching && !isAway && seen?.uid === activeId && seen.turn === turnKey(gameState) ? seen.glance : NO_GLANCE;
};
