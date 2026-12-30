import React, { useState } from 'react';
import { FORTUNES, nextFortune } from './fortunes';

const LAST_KEY = 'witchyWarthog.lastFortune';

const tellFortune = () => {
  const saved = localStorage.getItem(LAST_KEY);
  const next = nextFortune(saved === null ? -1 : Number(saved));
  localStorage.setItem(LAST_KEY, String(next));
  return next;
};

// A new fortune on every visit, and on every touch.
const CrystalBall: React.FC = () => {
  const [fortune, setFortune] = useState(tellFortune);
  return (
    <div className="crystal">
      <p className="crystal-fortune" role="status"><span key={fortune}>{FORTUNES[fortune]}</span></p>
      <button type="button" className="crystal-ball" onClick={() => setFortune(tellFortune())} aria-label="Ask the crystal ball">
        <span className="crystal-glass">
          <i className="crystal-mist" />
          <i className="crystal-mist crystal-mist-back" />
          <i key={fortune} className="crystal-flash" />
        </span>
        <svg viewBox="0 0 90 26" className="crystal-stand" aria-hidden="true">
          <path d="M16 2 Q45 18 74 2 L80 16 Q86 22 84 25 H6 Q4 22 10 16 Z" fill="#8a5a1c" stroke="#2b1608" strokeWidth="2" />
          <path d="M18 7 Q45 21 72 7" fill="none" stroke="#f0c040" strokeWidth="2.5" />
          <circle cx="45" cy="19" r="3" fill="#b79be8" />
        </svg>
      </button>
    </div>
  );
};

export default CrystalBall;
