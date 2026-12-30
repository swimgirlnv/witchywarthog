import React, { useState } from 'react';
import { Painted, type Box } from '../ui/painted';
import { glitter } from './sparks';

const BOX: Box = [-4, -4, 98, 66];
const PURR_COLORS = ['#ff9ad0', '#ffd0ea', '#c9a4ff'];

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

// The four legs are one painting, and the two on the far side are darker.
const Leg: React.FC<{ x: number; isFar?: boolean }> = ({ x, isFar }) => (
  <g transform={`translate(${x} 0)`} style={isFar ? { filter: 'brightness(0.6)' } : undefined}>
    <Painted className={`cat-leg ${isFar ? 'cat-leg-2' : ''}`} name="stroller-leg" box={BOX} />
  </g>
);

// Climbs up behind the notice board, strolls along the top, and disappears again. Whatever comes after it is the ground.
const Cat: React.FC<{ onPet: () => void }> = ({ onPet }) => {
  const [pets, setPets] = useState(0);
  const pet = (event: React.MouseEvent<HTMLButtonElement>) => {
    setPets(pets + 1);
    glitter(event.currentTarget.getBoundingClientRect(), PURR_COLORS);
    onPet();
  };
  return (
    <div className="cat-walk">
      <button type="button" className="cat" onClick={pet} aria-label="Pet the cat">
        <span key={pets} className={pets > 0 ? 'cat-purr' : undefined}>
          <svg viewBox="0 0 90 60" className="cat-walking">
            <Painted className="cat-tail" name="stroller-tail" box={BOX} />
            <Leg x={-3} isFar />
            <Leg x={36} isFar />
            <Leg x={4} />
            <Leg x={30} />
            <Painted name="stroller-body" box={BOX} />
            <CatHead />
          </svg>
          <svg viewBox="0 0 90 60" className="cat-sitting">
            <Painted name="stroller-sitting" box={BOX} />
            <CatHead />
          </svg>
        </span>
      </button>
    </div>
  );
};

export default Cat;
