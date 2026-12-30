import { useEffect, useRef, useState } from 'react';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { BID_SECONDS } from '../../duel';

const RETRY_SECONDS = 5;

// Counts down the bidder's time in an online game, and passes for them when it runs out.
// Every player's browser does this, so the duel goes on even if the bidder has left.
// Returns null when nobody is on the clock.
export const useBidClock = (): number | null => {
  const { gameState, activeRoomCode, viewerPlayerId, watcherUid, takeTurn, isPaused } = useGameState();
  const { duel } = gameState;
  const bidKey = !isPaused && activeRoomCode && (viewerPlayerId || watcherUid) && !isSoloGame(gameState) && duel ? `${duel.wizardId} ${duel.bidderId} ${duel.highestBid}` : null;
  const [clock, setClock] = useState({ bidKey, elapsed: 0 });
  const passForBidder = useRef(() => {});
  passForBidder.current = () => {
    if (!duel || watcherUid) return;
    // The server refuses this if the bidder still has time, or if someone else was quicker.
    takeTurn(duel.bidderId, 'passDuel', { atBid: duel.highestBid }).catch(() => {});
  };

  useEffect(() => {
    if (!bidKey) return;
    const startedAt = Date.now();
    let nextTry = BID_SECONDS + 1;
    setClock({ bidKey, elapsed: 0 });
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setClock({ bidKey, elapsed });
      if (elapsed < nextTry) return;
      nextTry = elapsed + RETRY_SECONDS;
      passForBidder.current();
    }, 1000);
    return () => clearInterval(timer);
  }, [bidKey]);

  if (!bidKey) return null;
  return Math.max(0, BID_SECONDS - (clock.bidKey === bidKey ? clock.elapsed : 0));
};
