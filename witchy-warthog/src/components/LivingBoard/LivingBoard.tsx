import React, { useEffect, useLayoutEffect, useState } from 'react';
import type { WildMagic } from '../../wildMagic';
import WildNight, { useWildNight } from './WildNight';
import './LivingBoard.css';

const DUSK_FIREFLIES = 6;
const MIDNIGHT_FIREFLIES = 16;

const between = (low: number, high: number) => low + Math.random() * (high - low);

const newFirefly = () => ({
  left: `${between(1, 97)}%`,
  top: `${between(6, 94)}%`,
  '--fly-x': `${between(-140, 140)}px`,
  '--fly-y': `${between(-110, 110)}px`,
  '--fly-time': `${between(14, 26)}s`,
  '--blink-time': `${between(3, 6.5)}s`,
  // Negative, so that they are already spread out when the board opens.
  '--fly-start': `${between(-26, 0)}s`,
} as React.CSSProperties);

const SETTLE_MS = 3000;
const FRAMES = 60;
const HICCUPS = 6;
// Fewer than about 35 pictures a second looks jerky.
const SLOW_FRAME_MS = 28;

// Kept for the whole visit, so that a slow computer is measured only once.
let isSlowComputer: boolean | null = null;

export const isKnownSlow = () => isSlowComputer === true;

// True when this computer can't keep up. The board then stands still instead of making the game feel slow.
export const useSlowComputer = () => {
  const [isSlow, setIsSlow] = useState(isSlowComputer === true);
  useEffect(() => {
    if (isSlowComputer !== null) return;
    let frame = 0;
    let last = 0;
    const gaps: number[] = [];
    const measure = (now: number) => {
      // Behind an open window nothing moves, so those frames say nothing.
      const isCovered = Boolean(document.querySelector('.ww-dialog-overlay'));
      if (last && !isCovered) gaps.push(now - last);
      last = isCovered ? 0 : now;
      if (gaps.length < FRAMES) {
        frame = requestAnimationFrame(measure);
        return;
      }
      // Without the worst ones, because a few hiccups are no reason to stop.
      const usual = gaps.sort((a, b) => a - b).slice(0, FRAMES - HICCUPS);
      isSlowComputer = usual.reduce((sum, gap) => sum + gap, 0) / usual.length > SLOW_FRAME_MS;
      setIsSlow(isSlowComputer);
    };
    const timer = setTimeout(() => { frame = requestAnimationFrame(measure); }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, []);
  return isSlow;
};

// The sky over the board's picture, from the player's own time of day to midnight. It is drawn by Backdrop, which outlives the board,
// so the hour is a variable on the page.
export const Sky: React.FC = () => (
  <div className="sky">
    <div className="sky-dusk" />
    <div className="sky-midnight"><div className="sky-stars" /><div className="sky-moon" /></div>
  </div>
);

// Fog and fireflies. They pass over the panels but under every card and word. Must come first in the board.
const LivingBoard: React.FC<{ night: number; wild: WildMagic | null }> = ({ night, wild }) => {
  const [fireflies] = useState(() => Array.from({ length: MIDNIGHT_FIREFLIES }, newFirefly));
  const isSlow = useSlowComputer();
  const wildNight = useWildNight(wild);

  useLayoutEffect(() => document.body.style.setProperty('--night', night.toFixed(3)), [night]);

  const awake = DUSK_FIREFLIES + Math.round(night * (MIDNIGHT_FIREFLIES - DUSK_FIREFLIES));
  const still = isSlow ? 'still' : '';
  return (
    <div className="ww-living" aria-hidden="true">
      <div className={`ww-air ww-air-far ${still}`}><WildNight {...wildNight} isFar /><div className="ww-fog" /></div>
      <div className={`ww-air ${still}`}>
        <div className="ww-fog" />
        {fireflies.slice(0, awake).map((style, index) => <i key={index} className="ww-firefly" style={style}><b /></i>)}
        <WildNight {...wildNight} />
      </div>
    </div>
  );
};

export default LivingBoard;
