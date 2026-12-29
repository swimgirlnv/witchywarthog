import React from 'react';

// One crystal for each school of magic, in brighter versions of the school colors.
const CRYSTAL_COLORS = ['#5aa9ff', '#ff6a5e', '#ffc83d', '#ff72c6', '#5fe07c', '#3fe0dc', '#a98bff'];
export const CRYSTAL_COUNT = CRYSTAL_COLORS.length;

const pointAt = (index: number, radius: number) => {
  const angle = (index / CRYSTAL_COUNT) * 2 * Math.PI - Math.PI / 2;
  return { x: 200 + radius * Math.cos(angle), y: 200 + radius * Math.sin(angle) };
};

// Joining every third point draws a seven-pointed star.
const STAR = Array.from({ length: CRYSTAL_COUNT }, (_, step) => {
  const { x, y } = pointAt((step * 3) % CRYSTAL_COUNT, 140);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}).join(' ');

interface MagicCircleProps {
  lit: number;
  state: 'idle' | 'casting' | 'failed';
}

const MagicCircle: React.FC<MagicCircleProps> = ({ lit, state }) => (
  <svg className={`magic-circle ${state}`} viewBox="0 0 400 400" aria-hidden="true">
    <defs>
      <radialGradient id="circle-glow">
        <stop offset="0%" stopColor="#b48cff" stopOpacity="0.75" />
        <stop offset="60%" stopColor="#6c3fd8" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#6c3fd8" stopOpacity="0" />
      </radialGradient>
      <path id="circle-words" d="M200,200 m-168,0 a168,168 0 1,1 336,0 a168,168 0 1,1 -336,0" />
    </defs>
    <circle className="circle-glow" cx="200" cy="200" r="200" fill="url(#circle-glow)" style={{ opacity: 0.45 + (lit / CRYSTAL_COUNT) * 0.55 }} />
    <g className="circle-ring circle-ring-outer">
      <circle cx="200" cy="200" r="190" />
      <circle cx="200" cy="200" r="160" />
      <text>
        <textPath href="#circle-words" textLength="1040">
          CONJURING ✦ SORCERY ✦ ALCHEMY ✦ ENCHANTMENT ✦ DRUIDRY ✦ THAUMATURGY ✦ NECROMANCY ✦
        </textPath>
      </text>
    </g>
    <g className="circle-ring circle-ring-inner">
      <circle cx="200" cy="200" r="140" />
      <circle cx="200" cy="200" r="62" />
      <polygon points={STAR} />
      {CRYSTAL_COLORS.map((color, index) => {
        const { x, y } = pointAt(index, 140);
        return (
          <g
            key={color}
            className={`circle-crystal ${index < lit ? 'lit' : ''}`}
            style={{ color }}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(index / CRYSTAL_COUNT) * 360})`}
          >
            <circle className="crystal-halo" r="22" />
            <path d="M0,-17 L9,-6 L7,12 L0,17 L-7,12 L-9,-6 Z" />
            <path className="crystal-facet" d="M0,-17 L0,17 M-9,-6 L0,-2 L9,-6" />
          </g>
        );
      })}
    </g>
  </svg>
);

export default MagicCircle;
