import React from 'react';
import { useSlowComputer } from '../LivingBoard/LivingBoard';
import { usePartOfDay } from './hour';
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
const PUFFS = [0, 1, 2, 3, 4];

const Chimney: React.FC = () => (
  <svg viewBox="0 0 40 60" className="village-chimney">
    <path d="M9 14 L31 12 L34 60 L7 60 Z" fill="#5b4a5e" stroke="#1f1526" strokeWidth="2.5" />
    <path d="M9 26 H32 M8 38 H33 M8 50 H33 M20 14 V26 M14 26 V38 M26 26 V38 M20 38 V50 M13 50 V60 M27 50 V60" stroke="#33263a" strokeWidth="2" />
    <path d="M10 15 L15 14 L14 58 L8 58 Z" fill="#9c88a4" opacity="0.4" />
    <path d="M4 5 L36 3 L37 13 L4 15 Z" fill="#7b4a2c" stroke="#1f1526" strokeWidth="2.5" />
  </svg>
);

// The sky, lights and smoke over the village picture. Drawn by Backdrop.
const VillageScene: React.FC = () => {
  const part = usePartOfDay();
  const isSlow = useSlowComputer();
  return (
    <div className={`village village-${part} ${isSlow ? 'still' : ''}`}>
      <div className="village-stage">
        <div className="village-shade" />
        <div className="village-sky">
          {(['dawn', 'day', 'dusk', 'night'] as const).map(name => (
            <div key={name} className={`village-sky-${name} ${name === part ? 'now' : ''}`}><i /></div>
          ))}
        </div>
        {CHIMNEYS.map(([x, y]) => (
          <div key={x} className="village-smoke" style={at(x, y, 40, 60)}>
            {PUFFS.map(puff => <i key={puff} style={{ animationDelay: `${puff * -2.2 - x / 500}s` }} />)}
            <Chimney />
          </div>
        ))}
        {LANTERNS.map(([x, y], index) => (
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
    </div>
  );
};

export default VillageScene;
