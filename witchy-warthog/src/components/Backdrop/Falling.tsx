import React, { useState } from 'react';
import { painted } from '../ui/painted';
import './Falling.css';

export type Flake = 'snow' | 'petal' | 'leaf' | 'gold';

const between = (low: number, high: number) => low + Math.random() * (high - low);

const newFlake = (kind: Flake) => {
  const isSnow = kind === 'snow';
  // The larger ones are nearer, and fall faster.
  const near = Math.random();
  const time = isSnow ? 24 - near * 13 : between(13, 22);
  return {
    kind,
    style: {
      left: `${between(-6, 98)}%`,
      width: `${isSnow ? 4 + near * 7 : 13 + near * 10}px`,
      '--drift': `${between(isSnow ? 10 : 60, isSnow ? 90 : 260)}px`,
      '--fall-time': `${time}s`,
      // Negative, so that they are already in the air when the page opens.
      '--fall-start': `${-Math.random() * time}s`,
      '--sway-time': `${between(2.2, 4.5)}s`,
    } as React.CSSProperties,
    backgroundImage: isSnow ? undefined : `url(${painted(`falling-${kind}`)})`,
  };
};

// Snow, petals or leaves over the whole page. Give it a key that changes with the kinds and the count.
const Falling: React.FC<{ kinds: Flake[]; count: number }> = ({ kinds, count }) => {
  const [flakes] = useState(() => Array.from({ length: count }, (_, index) => newFlake(kinds[index % kinds.length])));
  return (
    <div className="falling">
      {flakes.map(({ kind, style, backgroundImage }, index) => (
        <i key={index} className={`falling-${kind}`} style={style}><b style={{ backgroundImage }} /></i>
      ))}
    </div>
  );
};

export default Falling;
