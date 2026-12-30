import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { isSoloGame, useGameState } from '../contexts/GameStateContext';
import { useNewVersion } from '../services/newVersion';
import './LiveNotices.css';

// Short drops fix themselves before anyone needs to know.
const SHOW_AFTER_MS = 3000;
const REFUSED_SHOW_MS = 8000;

const useLasting = (isOn: boolean) => {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    if (!isOn) {
      setLasting(false);
      return;
    }
    const timer = setTimeout(() => setLasting(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isOn]);
  return lasting;
};

// Tells players about a lost connection, a move that was turned down and a new version of the game.
const LiveNotices: React.FC = () => {
  const { pathname } = useLocation();
  const { gameState, activeRoomCode, isMyTurn, roomStatus, hasUnsavedMoves, refusedMoves, isPaused } = useGameState();
  const [showRefused, setShowRefused] = useState(false);
  const hasNewVersion = useNewVersion();

  const isOnline = pathname === '/game' && activeRoomCode !== null;
  const isDisconnected = useLasting(isOnline && (roomStatus === 'reconnecting' || (hasUnsavedMoves && !isPaused)));
  // Reloading in the middle of a turn would lose your place in it.
  const isMidTurn = pathname === '/game' && isMyTurn && !gameState.gameEnded && (isOnline || isSoloGame(gameState));

  useEffect(() => {
    if (refusedMoves === 0) return;
    setShowRefused(true);
    const timer = setTimeout(() => setShowRefused(false), REFUSED_SHOW_MS);
    return () => clearTimeout(timer);
  }, [refusedMoves]);

  return (
    <div className="live-notices" role="status">
      {isDisconnected && (
        <p>{hasUnsavedMoves
          ? 'Connection lost. Keep this page open and your move will be sent as soon as you are back online.'
          : 'Connection lost. Reconnecting…'}</p>
      )}
      {isOnline && showRefused && (
        <p>Your last move didn&rsquo;t go through because the game had moved on. The board is up to date again.</p>
      )}
      {hasNewVersion && !isMidTurn && !hasUnsavedMoves && (
        <p>
          A new version of the game is ready.
          <button type="button" onClick={() => window.location.reload()}>Update</button>
        </p>
      )}
    </div>
  );
};

export default LiveNotices;
