import React, { useEffect, useState } from 'react';
import { FORTUNES, nextFortune } from './fortunes';

const LAST_KEY = 'witchyWarthog.lastFortune';
const SHOWN_MS = 8000;

const tellFortune = () => {
  const saved = localStorage.getItem(LAST_KEY);
  const next = nextFortune(saved === null ? -1 : Number(saved));
  localStorage.setItem(LAST_KEY, String(next));
  return next;
};

// The stone with the spiral in the village picture. It lights up when touched, and tells a fortune.
const RuneStone: React.FC = () => {
  const [told, setTold] = useState<{ fortune: number; count: number } | null>(null);
  useEffect(() => {
    if (!told) return undefined;
    const timer = setTimeout(() => setTold(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [told]);
  return (
    <>
      <button type="button" className="rune-stone" onClick={() => setTold({ fortune: tellFortune(), count: (told?.count ?? 0) + 1 })} aria-label="Ask the rune stone">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path key={told?.count} className={told ? 'lit' : undefined} d="M50 50C50 43 60 42 63 50C67 62 52 71 41 65C26 57 29 34 45 28C66 21 84 40 79 61" />
        </svg>
      </button>
      {told && <p key={told.count} className="village-says rune-fortune" role="status">{FORTUNES[told.fortune]}</p>}
    </>
  );
};

export default RuneStone;
