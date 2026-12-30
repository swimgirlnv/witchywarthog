import React, { useState } from 'react';
import { usePartOfDay } from './hour';
import { glitter } from './sparks';
import './Village.css';

const COUNT = 4;
const COLORS = ['#f4ffb0', '#d8ff5a', '#fff3a0'];

const between = (low: number, high: number) => low + Math.random() * (high - low);

const newFirefly = (_: unknown, index: number) => ({
  id: index,
  style: {
    // Spread out, so that they never start in one heap.
    left: `${((index + between(0.2, 0.8)) / COUNT) * 100}%`,
    top: `${between(10, 70)}%`,
    '--fly-x': `${between(-90, 90)}px`,
    '--fly-y': `${between(20, 60)}px`,
    '--fly-time': `${between(11, 19)}s`,
    '--blink-time': `${between(2, 4)}s`,
    '--fly-start': `${between(-19, 0)}s`,
  } as React.CSSProperties,
});

// They come out at dusk, and one that is caught is gone until the next visit.
const Fireflies: React.FC<{ onCatch: () => void }> = ({ onCatch }) => {
  const [flies, setFlies] = useState(() => Array.from({ length: COUNT }, newFirefly));
  const part = usePartOfDay();
  if (part !== 'dusk' && part !== 'night') return null;

  const catchFly = (event: React.MouseEvent<HTMLButtonElement>, id: number) => {
    glitter(event.currentTarget.getBoundingClientRect(), COLORS);
    setFlies(flies.filter(fly => fly.id !== id));
    onCatch();
  };

  return (
    <div className="village-fireflies">
      {flies.map(({ id, style }) => (
        <button key={id} type="button" className="village-firefly" style={style} onClick={event => catchFly(event, id)} aria-label="Catch the firefly"><i /></button>
      ))}
    </div>
  );
};

export default Fireflies;
