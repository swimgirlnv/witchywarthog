import React, { useEffect, useRef, useState } from 'react';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import type { DuelResult } from '../../duel';
import { playSound } from '../../sound/sound';
import Icon from '../ui/Icon';
import DuelResultDialog from './DuelResultDialog';

const NOTICE_MS = 7000;
// After the drums that open a duel.
const BID_WAIT_MS = 700;

// Shows everyone how a duel ended. Online that is a window, so that a duel opens for every player even when
// it is settled at once. Solo games have a duel almost every turn, so there it is a short notice.
const DuelOutcome: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, watcherUid } = useGameState();
  const { lastDuel, duel } = gameState;
  const isLoading = Boolean(activeRoomCode) && !viewerPlayerId && !watcherUid;
  // Undefined until the game has loaded, so that a duel from before a reload isn't shown again.
  const seenId = useRef<string | null | undefined>(undefined);
  const [result, setResult] = useState<DuelResult | null>(null);

  useEffect(() => {
    if (isLoading) return;
    const id = lastDuel?.id ?? null;
    if (seenId.current !== undefined && id !== seenId.current) {
      setResult(lastDuel ?? null);
      if (lastDuel) playSound(!viewerPlayerId || lastDuel.winnerId === viewerPlayerId ? 'duelWon' : 'duelOver');
    }
    seenId.current = id;
  }, [isLoading, lastDuel, viewerPlayerId]);

  // Players have to answer in time, so they hear it when the bidding gets to them.
  const isMyBid = Boolean(duel) && duel?.bidderId === viewerPlayerId;
  const duelWizardId = duel?.wizardId;
  useEffect(() => { if (duelWizardId) playSound('duel'); }, [duelWizardId]);
  useEffect(() => { if (isMyBid) playSound('bid', 1, BID_WAIT_MS); }, [isMyBid]);

  // A new duel takes the place of the last result.
  useEffect(() => {
    if (duel) setResult(null);
  }, [duel]);

  // Games in progress when the result window was added may hold a result without the bids.
  const showsWindow = Boolean(activeRoomCode && !isSoloGame(gameState) && result?.duel);

  useEffect(() => {
    if (!result || showsWindow) return;
    const timer = setTimeout(() => setResult(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [result, showsWindow]);

  if (result && showsWindow) return <DuelResultDialog result={result} onClose={() => setResult(null)} />;
  return <div className={result ? 'ww-duel-notice' : ''} role="status">{result && <><Icon name="swords" /> {result.message}</>}</div>;
};

export default DuelOutcome;
