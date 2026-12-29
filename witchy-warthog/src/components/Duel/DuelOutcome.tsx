import React, { useEffect, useRef, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import type { DuelResult } from '../../duel';
import DuelResultDialog from './DuelResultDialog';

const NOTICE_MS = 7000;

// Shows everyone how a duel ended. Online that is a window, so that a duel opens for every player even when
// it is settled at once. Solo games have a duel almost every turn, so there it is a short notice.
const DuelOutcome: React.FC = () => {
  const { gameState: { lastDuel, duel }, activeRoomCode, viewerPlayerId } = useGameState();
  const isLoading = Boolean(activeRoomCode) && !viewerPlayerId;
  // Undefined until the game has loaded, so that a duel from before a reload isn't shown again.
  const seenId = useRef<string | null | undefined>(undefined);
  const [result, setResult] = useState<DuelResult | null>(null);

  useEffect(() => {
    if (isLoading) return;
    const id = lastDuel?.id ?? null;
    if (seenId.current !== undefined && id !== seenId.current) setResult(lastDuel ?? null);
    seenId.current = id;
  }, [isLoading, lastDuel]);

  // A new duel takes the place of the last result.
  useEffect(() => {
    if (duel) setResult(null);
  }, [duel]);

  // Games in progress when the result window was added may hold a result without the bids.
  const showsWindow = Boolean(activeRoomCode && result?.duel);

  useEffect(() => {
    if (!result || showsWindow) return;
    const timer = setTimeout(() => setResult(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [result, showsWindow]);

  if (result && showsWindow) return <DuelResultDialog result={result} onClose={() => setResult(null)} />;
  return <div className={result ? 'ww-duel-notice' : ''} role="status">{result && `⚔️ ${result.message}`}</div>;
};

export default DuelOutcome;
