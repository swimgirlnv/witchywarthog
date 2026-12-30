import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { everySecond } from '../../services/ticker';
import { formatTimeLeft, secondsUntil } from './useTurnTitle';
import { playSound } from '../../sound/sound';
import './Progress.css';

// The second chime comes with this many seconds left.
const LAST_CALL_SECONDS = 30;

// Asks a player who seems to have walked away to come back, before an AI player moves for them.
const StillThere: React.FC<{ playsAt: number }> = ({ playsAt }) => {
  const [, refresh] = useState(0);
  useEffect(() => everySecond(() => refresh(count => count + 1)), []);
  const left = secondsUntil(playsAt);
  const isLastCall = left <= LAST_CALL_SECONDS;
  useEffect(() => { playSound('nudge'); }, [isLastCall]);

  return createPortal(
    <div className="ww-still-there">
      <strong role="alert">Are you still there?</strong>
      {left > 0 && <span>An AI player takes over in <b>{formatTimeLeft(left)}</b></span>}
    </div>,
    document.body,
  );
};

export default StillThere;
