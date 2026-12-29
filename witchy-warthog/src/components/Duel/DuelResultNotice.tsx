import React, { useEffect, useRef, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';

const SHOW_MS = 7000;

// Tells everyone who won, because the duel window closes with the last pass.
const DuelResultNotice: React.FC = () => {
  const { lastDuel } = useGameState().gameState;
  const seenId = useRef(lastDuel?.id);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!lastDuel || lastDuel.id === seenId.current) return;
    seenId.current = lastDuel.id;
    setMessage(lastDuel.message);
  }, [lastDuel]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return <div className={message ? 'ww-duel-notice' : ''} role="status">{message && `⚔️ ${message}`}</div>;
};

export default DuelResultNotice;
