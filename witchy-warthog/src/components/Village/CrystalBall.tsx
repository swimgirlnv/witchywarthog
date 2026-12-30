import React, { useState } from 'react';
import { Painted } from '../ui/painted';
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
        <svg viewBox="0 52 100 60" className="crystal-stand" aria-hidden="true"><Painted name="crystal-stand" box={[0, 0, 100, 112]} /></svg>
      </button>
    </div>
  );
};

export default CrystalBall;
