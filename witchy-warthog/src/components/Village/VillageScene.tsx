import React, { useState } from 'react';
import { useSlowComputer } from '../LivingBoard/LivingBoard';
import { Painted, painted } from '../ui/painted';
import Fireworks from '../Holiday/Fireworks';
import { useHoliday } from '../Holiday/hooks';
import { usePartOfDay } from './hour';
import { SEASON, type Season } from './season';
import './VillageScene.css';

// Everything here is placed in the pixels of the village picture, which is 1742 by 990.
const at = (x: number, y: number, width: number, height: number) => ({
  left: `${(x - width / 2) / 17.42}%`,
  top: `${(y - height / 2) / 9.9}%`,
  width: `${width / 17.42}%`,
  height: `${height / 9.9}%`,
});

const WINDOWS = [
  [377, 256, 24, 44], [519, 292, 30, 50], [657, 251, 24, 42], [295, 369, 24, 42], [724, 369, 24, 42], [411, 425, 24, 42],
  [1160, 158, 24, 38], [1196, 158, 28, 40], [1233, 158, 24, 38],
  [1380, 458, 42, 62], [1527, 427, 24, 44], [1549, 611, 28, 52],
];
// The order in which people come home.
const LIT_AFTER = [3, 1, 5, 8, 6, 2, 10, 9, 11, 4, 7, 0];
const LANTERNS = [[151, 208], [64, 353], [1624, 318], [1684, 447], [350, 90], [695, 87]];
const CHIMNEYS = [[448, 196], [1478, 292]];
// The pumpkins with a face, from art/seasons.py.
const JACK_O_LANTERNS = [[1296, 696], [704, 541], [560, 804]];
const LIGHTS = SEASON === 'autumn' ? [...LANTERNS, ...JACK_O_LANTERNS] : LANTERNS;
const PUFFS = [0, 1, 2, 3, 4];

const Chimney: React.FC = () => (
  <svg viewBox="0 0 40 60" className="village-chimney"><Painted name="chimney-stack" box={[0, 0, 40, 60]} />{SEASON === 'winter' && <Painted name="chimneysnow-cap" box={[0, 0, 40, 60]} />}</svg>
);

// What falls from the sky or the trees, and how much of it.
const FALLING: Record<Season, { count: number; kinds: string[] }> = {
  spring: { count: 16, kinds: ['petal'] },
  summer: { count: 0, kinds: [] },
  autumn: { count: 16, kinds: ['leaf', 'gold'] },
  winter: { count: 44, kinds: ['snow'] },
};

const between = (low: number, high: number) => low + Math.random() * (high - low);

const newFalling = () => {
  const { count, kinds } = FALLING[SEASON];
  return Array.from({ length: count }, (_, index) => {
    const kind = kinds[index % kinds.length];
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
        backgroundImage: isSnow ? undefined : `url(${painted(`falling-${kind}`)})`,
      } as React.CSSProperties,
    };
  });
};

// The sky, lights and smoke over the village picture. Drawn by Backdrop.
const VillageScene: React.FC = () => {
  const part = usePartOfDay();
  const isSlow = useSlowComputer();
  const isNewYear = useHoliday()?.id === 'new-year';
  const [falling] = useState(newFalling);
  return (
    <div className={`village village-${part} ${isSlow ? 'still' : ''}`}>
      <div className="village-stage">
        <div className="village-shade" />
        <div className="village-sky">
          {(['dawn', 'day', 'dusk', 'night'] as const).map(name => (
            <div key={name} className={`village-sky-${name} ${name === part ? 'now' : ''}`}><i /></div>
          ))}
        </div>
        {isNewYear && (part === 'dusk' || part === 'night') && <div className="village-fireworks"><Fireworks count={5} /></div>}
        {CHIMNEYS.map(([x, y]) => (
          <div key={x} className="village-smoke" style={at(x, y, 40, 60)}>
            {PUFFS.map(puff => <i key={puff} style={{ animationDelay: `${puff * -2.2 - x / 500}s` }} />)}
            <Chimney />
          </div>
        ))}
        {LIGHTS.map(([x, y], index) => (
          <i key={x} className="village-lantern" style={{ ...at(x, y, 120, 120), animationDelay: `${index * -1.3}s` }} />
        ))}
        {WINDOWS.map(([x, y, width, height], index) => {
          const animationDelay = `${0.6 + LIT_AFTER[index] * 0.45}s`;
          return (
            <span key={`${x}-${y}`} className="village-window" style={at(x, y, width, height)}>
              <b style={{ animationDelay }} />
              <i style={{ animationDelay }} />
            </span>
          );
        })}
      </div>
      <div className="village-falling">
        {falling.map(({ kind, style: { backgroundImage, ...style } }, index) => (
          <i key={index} className={`falling-${kind}`} style={style}><b style={{ backgroundImage }} /></i>
        ))}
      </div>
    </div>
  );
};

export default VillageScene;
