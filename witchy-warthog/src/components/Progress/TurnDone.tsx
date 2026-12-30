import React, { useEffect, useRef } from 'react';
import { callName } from '../../names';
import { createPortal } from 'react-dom';
import { endTurnState, useGameState } from '../../contexts/GameStateContext';
import { kingdomTint } from '../Kingdom/kingdom';
import './Progress.css';

const BASE_MS = 2200;
const MS_PER_CHARACTER = 25;
const LONGEST_MS = 6000;

// Says that the turn is done and what it brought, long enough to read it, and then passes the turn on.
// Render it only once the active player has nothing left to do.
const TurnDone: React.FC<{ message: string }> = ({ message }) => {
  const { gameState, viewerPlayerId, endTurn } = useGameState();
  const { players, currentPlayerIndex } = gameState;
  const active = players[currentPlayerIndex];
  const ms = Math.min(LONGEST_MS, BASE_MS + message.length * MS_PER_CHARACTER);

  const pass = useRef(endTurn);
  useEffect(() => { pass.current = endTurn; });
  useEffect(() => {
    const timer = setTimeout(() => pass.current(), ms);
    return () => clearTimeout(timer);
  }, [ms]);

  const after = endTurnState(gameState);
  const next = after.gameEnded ? 'On to the final scores' : players.length > 1 ? `Next: ${callName(players[after.currentPlayerIndex])}` : 'On to the next round';

  return createPortal(
    <button type="button" className="ww-turn-over" onClick={() => endTurn()} {...kingdomTint(active.name)}>
      <span role="status">
        <strong>{viewerPlayerId ? 'Your turn is done' : `${callName(active)}'s turn is done`}</strong>
        <span>{message}</span>
      </span>
      <span className="ww-turn-over-next">{next} <span aria-hidden="true">➜</span></span>
      <i key={ms} style={{ animationDuration: `${ms}ms` }} aria-hidden="true" />
    </button>,
    document.body,
  );
};

export default TurnDone;
