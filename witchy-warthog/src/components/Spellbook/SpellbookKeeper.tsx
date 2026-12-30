import React, { useEffect, useRef } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser, useSpellbook } from '../../profile/hooks';
import { isCollected, playedCards, wonQuests } from '../../profile/spellbook';
import { addToSpellbook } from '../../services/spellbook';

// Writes the cards a player plays, and the secret quest they complete, into their spellbook during the game, so that cards they lose again
// and games that never finish count too. Shows nothing.
const SpellbookKeeper: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, hasUnsavedMoves } = useGameState();
  const user = useAuthUser();
  // Without a seat of their own, such as when several people share one screen, nobody's book is the right one.
  const uid = user && viewerPlayerId && (!activeRoomCode || viewerPlayerId === user.uid) ? user.uid : null;
  const { book } = useSpellbook(uid, true);
  // Each card is sent once, because a refused one would otherwise be sent again and again.
  const sent = useRef(new Set<string>());

  useEffect(() => { sent.current = new Set(); }, [uid]);

  useEffect(() => {
    // A move that isn't saved yet can still be refused.
    if (!uid || !book || hasUnsavedMoves) return;
    const player = gameState.players.find(({ id }) => id === viewerPlayerId);
    const ids = player ? [...playedCards(player), ...wonQuests(gameState, player)].filter(id => !isCollected(book, id) && !sent.current.has(id)) : [];
    if (ids.length === 0) return;
    ids.forEach(id => sent.current.add(id));
    addToSpellbook(uid, ids).catch(() => {});
  }, [book, gameState, hasUnsavedMoves, uid, viewerPlayerId]);

  return null;
};

export default SpellbookKeeper;
