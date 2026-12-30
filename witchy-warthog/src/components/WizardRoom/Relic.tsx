import React from 'react';
import './WizardRoom.css';

// A potion or relic for each badge, by badge id. Each one stands on the bottom of a 72 by 72 square.
// Shapes without a stroke are details, and are left out of the dusty outline of a badge still to be earned.
const RELICS: Record<string, { glow: string; art: React.ReactNode }> = {
  // A round flask with a paw print.
  'first-game': { glow: '#3fe0dc', art: <>
    <path className="ink" fill="#d9f6ff" d="M30 8h12v18a22 22 0 1 1-12 0z" />
    <path fill="#25b8b4" d="M16.500 42h39a19.500 19.500 0 1 1-39 0z" />
    <path className="ink" fill="#b5793f" d="M29 3h14v8H29z" />
    <path fill="#e8fffb" d="M36 46c5 0 8 5 7 8s-4 2-7 2-6 1-7-2 2-8 7-8z" />
    <path className="dots" stroke="#e8fffb" d="M27 45h.1M32 41h.1M40 41h.1M45 45h.1" />
    <path className="shine" d="M20 40q3-8 9-10" />
  </> },
  // A candle that has burned for a while.
  'games-10': { glow: '#ffb84a', art: <>
    <g className="flame"><path className="ink" fill="#ff9d2e" d="M36 4q11 12 5 19-5 4-10 0-6-7 5-19z" /><path fill="#fff0a8" d="M36 12q5 7 2 10h-4q-3-3 2-10z" /></g>
    <path className="ink" fill="#fbeed0" d="M26 30q10-6 20 0v29H26z" />
    <path fill="#e4cf9f" d="M26 32q3 0 3 8t4 0 3-6h10v-4q-10-6-20 0z" />
    <path className="ink" fill="#c08a2a" d="M14 58h44l-6 11H20z" />
    <path className="ink" fill="none" d="M57 60q9-2 7 5-3 4-10 2" />
  </> },
  // An old tree under a glass bell.
  'games-50': { glow: '#5fe07c', art: <>
    <path className="ink" fill="#cdeee6" d="M12 60V32a24 25 0 0 1 48 0v28z" />
    <path fill="#7a4a22" d="M32 58q4-9 1-18h6q-2 9 3 18z" />
    <path fill="#3f9d4c" d="M36 14q10-2 13 7 7 6 1 13-6 8-14 5-9 3-14-5-5-7 2-13 3-8 12-7z" />
    <path fill="#7ed67a" d="M30 19q7-4 11 1-7 0-9 5-5-1-2-6z" />
    <path className="ink" fill="#8a5527" d="M8 59h56v10H8z" />
    <path className="shine" d="M18 48V34q1-9 8-13" />
  </> },
  // A cup with tusks for handles.
  'online-win': { glow: '#ffd34d', art: <>
    <path className="ink" fill="#fff6df" d="M18 14Q2 14 4 26t18 12l-1-7Q9 30 10 24t9-4zM54 14q16 0 14 12T50 38l1-7q12-1 11-7t-9-4z" />
    <path className="ink" fill="#f2b92f" d="M16 6h40q0 34-16 38v10h10v14H22V54h10V44Q16 40 16 6z" />
    <path fill="#ffe28a" d="M21 10h7q0 20 5 29-11-5-12-29z" />
    <path fill="#8f5a10" d="M27 58h18v6H27z" />
    <path fill="#c33a2c" d="M36 14l3 6 6 1-4.500 4 1 6-5.500-3-5.500 3 1-6-4.500-4 6-1z" />
  </> },
  // A sword in its stone.
  'online-wins-10': { glow: '#8fc4ff', art: <>
    <path className="ink" fill="#dbe8f5" d="M31 24h10v34H31z" />
    <path fill="#9fb4cc" d="M36 25h4v32h-4z" />
    <path className="ink" fill="#e0a52c" d="M21 19h30v7H21z" />
    <path className="ink" fill="#7a3f9c" d="M32 8h8v11h-8z" />
    <circle className="ink" cx="36" cy="6" r="4.500" fill="#ff5f7a" />
    <path className="ink" fill="#837c98" d="M8 69q-1-14 10-17l9-4 18 1q18 3 19 20z" />
    <path fill="#a9a2bd" d="M16 60q4-6 12-7l-4 7z" />
  </> },
  // Fire kept in a tall flask.
  'streak-3': { glow: '#ff7a45', art: <>
    <path className="ink" fill="#ffe3cf" d="M29 10h14v16l11 14v23q0 6-6 6H24q-6 0-6-6V40l11-14z" />
    <g className="flame"><path fill="#ff5a2a" d="M36 24q3 8 9 14 7 9 3 18-5 9-13 9-11 0-13-9-1-8 5-14 1 5 4 5 3-9 5-23z" /><path fill="#ffd34d" d="M36 43q8 8 5 15-2 5-6 5-6 0-6-6t7-14z" /></g>
    <path className="ink" fill="#b5793f" d="M28 4h16v8H28z" />
    <path className="shine" d="M23 58V43l7-9" />
  </> },
  // A cauldron filled to the brim.
  'full-table': { glow: '#8bf05a', art: <>
    <path className="ink" fill="#45405c" d="M9 32h54q5 36-27 36T9 32z" />
    <path className="ink" fill="#5fcf3c" d="M8 31q0-10 28-10t28 10-28 9-28-9z" />
    <circle className="bubble" cx="25" cy="28" r="5" fill="#b4f58a" /><circle className="bubble late" cx="44" cy="26" r="6.500" fill="#b4f58a" /><circle className="bubble" cx="36" cy="16" r="3.500" fill="#8bf05a" />
    <path fill="#6b6488" d="M14 44q2 12 11 17-13-3-14-17z" />
    <path className="ink" fill="#45405c" d="M16 62l-5 8M56 62l5 8" />
  </> },
  // A crystal ball.
  'solo-win': { glow: '#c79bff', art: <>
    <circle className="ink" cx="36" cy="31" r="25" fill="#8a56e0" />
    <path fill="#c9a4ff" d="M18 34q9-14 20-6t16-4q0 22-18 24-15 0-18-14z" />
    <path fill="#fff" d="M43 28l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM28 20l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
    <path className="ink" fill="#d9a02c" d="M19 52q17 9 34 0l6 17H13z" />
    <path className="shine" d="M17 26q3-9 11-12" />
  </> },
  // A brain in a jar.
  'solo-expert': { glow: '#ff9ad5', art: <>
    <path className="ink" fill="#c5f3e6" d="M14 16h44v46q0 7-7 7H21q-7 0-7-7z" />
    <path fill="#7fdcc4" d="M16 26h40v36q0 5-5 5H21q-5 0-5-5z" />
    <path fill="#f58bb5" d="M36 32q7-4 11 2 6 3 4 10 1 8-7 9-2 4-8 3-6 1-8-3-8-1-7-9-2-7 4-10 4-6 11-2z" />
    <path className="crease" d="M36 33v22M28 38q5 0 4 5M44 38q-5 0-4 5M25 47q5-2 7 2M47 47q-5-2-7 2" />
    <path className="ink" fill="#c08a2a" d="M11 7h50v10H11z" />
    <path className="shine" d="M20 58V32" />
  </> },
  // A small potion of sparks.
  'score-100': { glow: '#ffe45e', art: <>
    <path className="ink" fill="#eef4ff" d="M29 14h14v16l17 31q3 8-5 8H17q-8 0-5-8l17-31z" />
    <path fill="#ffca3a" d="M23 45h26l9 17q1 5-4 5H18q-5 0-4-5z" />
    <path className="twinkle" fill="#fff" d="M30 48l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM45 54l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
    <path className="ink" fill="#b5793f" d="M27 7h18v8H27z" />
  </> },
  // A star that shines on its own.
  'score-200': { glow: '#fff08a', art: <>
    <path className="ink" fill="#ffd12e" d="M36 3l8 17 19 2-14 13 4 18-17-9-17 9 4-18L9 22l19-2z" />
    <path fill="#fff3b0" d="M36 11l5 12-5 14-12 6 3-11-9-8 13-2z" />
    <path className="ink" fill="#6d4ba3" d="M31 50h10v9h12v10H19V59h12z" />
  </> },
  // A scroll and a quill.
  'spells-25': { glow: '#ffe0a0', art: <>
    <path className="ink" fill="#f7e6b8" d="M14 16h36v44H14z" />
    <path className="crease" d="M21 27h22M21 34h17M21 41h20M21 48h12" />
    <path className="ink" fill="#dcbf7d" d="M9 10h46q4 5 0 9H9q-4-4 0-9zM9 59h46q4 5 0 10H9q-4-5 0-10z" />
    <path className="ink" fill="#7fb2ff" d="M39 55q3-28 26-42 4 23-20 38z" />
    <path className="crease" d="M37 60l20-34" />
  </> },
  // A model of a tower.
  'towers-50': { glow: '#b9a7ff', art: <>
    <path className="ink" fill="#a79fc4" d="M22 34h28l4 35H18z" />
    <path className="ink" fill="#a33a5a" d="M16 35L36 5l20 30z" />
    <path className="ink" fill="#a79fc4" d="M8 48h14v21H6zM50 48h14l2 21H50z" />
    <path fill="#ffd76a" d="M32 50v-6a4 5 0 0 1 8 0v6z" /><path fill="#ffd76a" d="M12 58h5v6h-5zM55 58h5v6h-5z" />
    <path className="ink" fill="#6b4020" d="M30 69v-8a6 6 0 0 1 12 0v8z" />
  </> },
  // A headmaster's hat.
  'wizards-50': { glow: '#a98bff', art: <>
    <path className="ink" fill="#5b3cb0" d="M18 58Q24 22 48 4q-1 11 8 15-9 0-8 8 5 16 7 31z" />
    <path fill="#7d5cdb" d="M25 52q3-22 17-36-7 16-8 36z" />
    <path className="ink" fill="#5b3cb0" d="M4 61q6-9 32-9t32 9-32 8-32-8z" />
    <path fill="#f0b93a" d="M20 47q17 6 33 0l2 9q-18 6-37 0z" />
    <path className="twinkle" fill="#ffe58a" d="M40 28l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" />
  </> },
  // An owl carved from stone.
  'familiars-50': { glow: '#6fdcff', art: <>
    <path className="ink" fill="#6d9fd0" d="M16 8q8 6 20 5 12 1 20-5 0 12-1 20 6 34-19 34T17 28q-1-8-1-20z" />
    <path fill="#cfe5f7" d="M26 40q10-7 20 0 0 18-10 20-10-2-10-20z" />
    <circle className="ink" cx="27" cy="25" r="8" fill="#fff7d6" /><circle className="ink" cx="45" cy="25" r="8" fill="#fff7d6" />
    <circle cx="28" cy="25" r="3.500" fill="#2b1538" /><circle cx="44" cy="25" r="3.500" fill="#2b1538" />
    <path className="ink" fill="#f0a93a" d="M32 31h8l-4 8z" />
    <path className="ink" fill="#837c98" d="M14 60h44v9H14z" />
  </> },
  // A jewel on its cushion.
  'treasures-25': { glow: '#59e0ff', art: <>
    <path className="ink" fill="#3dbfe8" d="M20 12h32l12 15-28 30L8 27z" />
    <path fill="#a8efff" d="M20 13l-10 14h14l12-14zM24 28l12 26L11 28z" />
    <path className="crease" d="M9 27h54M24 27l12 28 12-28-12-14z" />
    <path className="ink" fill="#a82c55" d="M8 57q28 7 56 0 6 5 0 12-28-5-56 0-6-7 0-12z" />
  </> },
  // A medal on its stand.
  'tiles-20': { glow: '#ffb35e', art: <>
    <path className="ink" fill="#c33a5e" d="M20 4h12l8 22-9 6zM52 4H40l-8 22 9 6z" />
    <circle className="ink" cx="36" cy="42" r="18" fill="#f2b92f" />
    <circle cx="36" cy="42" r="12" fill="#ffe08a" />
    <path fill="#a86a12" d="M36 32l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
    <path className="ink" fill="#8a5527" d="M14 62h44v7H14z" />
  </> },
  // One jewel for each kingdom.
  'all-kingdoms': { glow: '#ffd34d', art: <>
    <path className="ink" fill="#f2b92f" d="M10 54L5 20l15 14L36 8l16 26 15-14-5 34z" />
    <path fill="#ffe28a" d="M36 14l10 22-10 12-10-12z" />
    <path className="ink" fill="#d99a20" d="M9 53h54v14H9z" />
    <circle cx="16" cy="60" r="3.500" fill="#2fa348" /><circle cx="24" cy="60" r="3.500" fill="#e04634" /><circle cx="32" cy="60" r="3.500" fill="#2b8fd8" /><circle cx="40" cy="60" r="3.500" fill="#fff0a0" /><circle cx="48" cy="60" r="3.500" fill="#8a49d0" /><circle cx="56" cy="60" r="3.500" fill="#fffdf4" />
    <circle className="ink" cx="5" cy="19" r="3.500" fill="#ff5f7a" /><circle className="ink" cx="36" cy="7" r="4.500" fill="#59e0ff" /><circle className="ink" cx="67" cy="19" r="3.500" fill="#ff5f7a" />
  </> },
};

const Relic: React.FC<{ badgeId: string; isEarned: boolean }> = ({ badgeId, isEarned }) => {
  const relic = RELICS[badgeId];
  return (
    <svg
      className={`relic ${isEarned ? 'earned' : 'dusty'}`}
      viewBox="-4 -2 80 74"
      style={{ '--glow': relic.glow } as React.CSSProperties}
      aria-hidden="true"
    >
      {relic.art}
    </svg>
  );
};

export default Relic;
