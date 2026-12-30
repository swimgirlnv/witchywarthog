import React from 'react';
import { painted } from '../ui/painted';
import { mixed } from '../../wildMagic';
import './Fireworks.css';

const COLORS = ['gold', 'pink', 'blue', 'violet', 'green'];

const pick = (seed: number, low: number, high: number) => low + (mixed(seed) % 1000) / 1000 * (high - low);

// A show that goes on for as long as it is on the page. It fills the box that it is in.
const Fireworks: React.FC<{ count: number; seed?: number }> = ({ count, seed = 0 }) => (
  <div className="fireworks" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => {
      const at = seed + index * 83 + 7;
      const seconds = pick(at, 4.5, 7.5);
      return (
        <i
          key={index}
          style={{
            // Spread out, so that they don't all go off in one corner.
            left: `${((index * 3) % count + pick(at + 1, 0.15, 0.85)) / count * 100}%`,
            top: `${pick(at + 2, 8, 88)}%`,
            '--size': pick(at + 3, 0.55, 1.15).toFixed(2),
            '--time': `${seconds.toFixed(2)}s`,
            '--start': `${(-pick(at + 4, 0, seconds)).toFixed(2)}s`,
          } as React.CSSProperties}
        >
          <img src={painted(`firework-${COLORS[(index + seed) % COLORS.length]}`)} alt="" />
          <img src={painted(`firework-${COLORS[(index + seed + 1) % COLORS.length]}`)} alt="" />
        </i>
      );
    })}
  </div>
);

export default Fireworks;
