import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { replayIdOf } from '../../replay/recorder';
import { loadReplay } from '../../replay/store';

const RETRY_MS = 500;
const MOST_TRIES = 6;

// Shown with the final scores, once the last turn has been saved. Games that were played elsewhere don't have a replay.
const ReplayLink: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const [isReady, setIsReady] = useState(false);
  const id = viewerPlayerId && gameState.startedAt ? replayIdOf(gameState, activeRoomCode) : null;

  useEffect(() => {
    setIsReady(false);
    if (!id) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const look = async (triesLeft: number) => {
      const saved = await loadReplay(id).catch(() => null);
      if (stopped) return;
      if (saved?.replay.end) setIsReady(true);
      else if (triesLeft > 0) timer = setTimeout(() => look(triesLeft - 1), RETRY_MS);
    };
    look(MOST_TRIES);
    return () => { stopped = true; clearTimeout(timer); };
  }, [id]);

  return isReady ? <Link to={`/replay/${id}`} className="ww-confirm ww-replay-link">Replay this game</Link> : null;
};

export default ReplayLink;
