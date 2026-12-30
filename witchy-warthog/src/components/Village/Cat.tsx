import React from 'react';

const FUR = '#17111f';

// Climbs up behind the notice board, strolls along the top, and disappears again. Whatever comes after it is the ground.
const Cat: React.FC = () => (
  <div className="cat-walk" aria-hidden="true">
    <div className="cat">
      <svg viewBox="0 0 90 60" className="cat-walking">
        <path className="cat-tail" d="M20 30 Q4 30 7 12 Q8 6 13 8" fill="none" stroke={FUR} strokeWidth="5" strokeLinecap="round" />
        <g stroke={FUR} strokeWidth="6.5" strokeLinecap="round">
          <path className="cat-leg cat-leg-2" d="M27 38 L26 57" />
          <path className="cat-leg" d="M33 38 L33 57" />
          <path className="cat-leg" d="M57 38 L57 57" />
          <path className="cat-leg cat-leg-2" d="M62 38 L63 57" />
        </g>
        <path d="M19 32 Q22 23 40 26 Q56 28 63 23 Q71 28 66 40 Q50 46 28 43 Q18 41 19 32 Z" fill={FUR} />
        <CatHead x={71} y={20} />
      </svg>
      <svg viewBox="0 0 90 60" className="cat-sitting">
        <path className="cat-tail-sitting" d="M34 54 Q16 58 13 46 Q12 40 17 40" fill="none" stroke={FUR} strokeWidth="5" strokeLinecap="round" />
        <path d="M30 58 Q24 40 40 30 Q50 22 58 28 Q64 40 60 58 Z" fill={FUR} />
        <CatHead x={56} y={18} />
      </svg>
    </div>
  </div>
);

const CatHead: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-10 -4 L-9 -16 L-3 -10 Q0 -11 3 -10 L9 -16 L10 -4 Q12 9 0 9 Q-12 9 -10 -4 Z" fill={FUR} />
    <g className="cat-eyes" fill="#d9f26b">
      <ellipse cx="-3.6" cy="-1.5" rx="2.4" ry="2.8" />
      <ellipse cx="4.6" cy="-1.5" rx="2.4" ry="2.8" />
      <path d="M-3.6 -4 V1 M4.6 -4 V1" stroke="#17111f" strokeWidth="1.2" />
    </g>
    <path d="M-0.5 2.5 L1.8 2.5 L0.6 4 Z" fill="#e58aa0" />
  </g>
);

export default Cat;
