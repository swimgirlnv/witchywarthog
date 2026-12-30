import React from 'react';
import { Painted, type Box } from '../ui/painted';

const BOX: Box = [-4, -4, 98, 66];

// The cat that somebody turns into after the wrong potion, see Hexed.tsx.
export const CatHead: React.FC = () => (
  <>
    <Painted name="stroller-head" box={BOX} />
    <g className="cat-eyes">
      {[67.5, 76].map(x => (
        <g key={x}>
          <ellipse cx={x} cy="17.5" rx="3.2" ry="3.4" fill="#160c22" />
          <ellipse cx={x} cy="17.7" rx="2.4" ry="2.6" fill="#a6f06a" />
          <ellipse cx={x} cy="17.7" rx="0.8" ry="2.2" fill="#160c22" />
          <circle cx={x - 0.9} cy="16.5" r="0.7" fill="#fff" />
        </g>
      ))}
    </g>
  </>
);
