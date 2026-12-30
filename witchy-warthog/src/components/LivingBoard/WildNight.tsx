import React, { useEffect, useLayoutEffect, useState } from 'react';
import Fireworks from '../Holiday/Fireworks';
import { painted } from '../ui/painted';
import { mixed, type WildMagic } from '../../wildMagic';
import './WildNight.css';

const FADE_MS = 4000;
const METEORS = 18;
const MOTHS = 6;

// Between low and high, and the same on every screen.
const pick = (seed: number, low: number, high: number) => low + (mixed(seed) % 1000) / 1000 * (high - low);

const newMeteor = (index: number) => {
  const seed = index * 97 + 11;
  const seconds = pick(seed, 13, 27);
  return {
    left: `${pick(seed + 1, -15, 85)}%`,
    top: `${pick(seed + 2, -25, 45)}%`,
    '--size': pick(seed + 3, 0.45, 1).toFixed(2),
    '--angle': `${pick(seed + 4, 20, 32)}deg`,
    '--time': `${seconds}s`,
    // Set by the clock, so that everyone at the table sees the same one fall, also after a reload.
    '--start': `${-((Date.now() / 1000 + pick(seed + 5, 0, seconds)) % seconds)}s`,
    backgroundImage: `url(${painted(index % 3 === 0 ? 'meteor-violet' : 'meteor-blue')})`,
  } as React.CSSProperties;
};

const newMoth = (index: number) => {
  const seed = index * 89 + 5;
  return {
    left: `${(index + pick(seed, 0.1, 0.9)) / MOTHS * 100}%`,
    top: `${pick(seed + 1, 12, 88)}%`,
    '--fly-x': `${pick(seed + 2, 90, 190) * (index % 2 ? 1 : -1)}px`,
    '--fly-y': `${pick(seed + 3, -120, 120)}px`,
    '--fly-time': `${pick(seed + 4, 13, 22)}s`,
    '--fly-start': `${-pick(seed + 5, 0, 22)}s`,
    '--flap-time': `${pick(seed + 6, 0.32, 0.5)}s`,
    '--lean': `${pick(seed + 7, -25, 25)}deg`,
  } as React.CSSProperties;
};

const Meteors: React.FC<{ isFar?: boolean }> = ({ isFar }) => {
  const [meteors] = useState(() => Array.from({ length: METEORS }, (_, index) => newMeteor(index)));
  // Every other one falls in front of the panels.
  return <>{meteors.map((style, index) => (index % 2 !== 0) === Boolean(isFar) && <i key={index} className="ww-meteor" style={style} />)}</>;
};

const Moths: React.FC = () => {
  const [moths] = useState(() => Array.from({ length: MOTHS }, (_, index) => newMoth(index)));
  return (
    <>
      {moths.map((style, index) => (
        <i key={index} className="ww-moth" style={style}>
          <b><img src={painted('moth-wing')} alt="" /><img className="left" src={painted('moth-wing')} alt="" /><img src={painted('moth-body')} alt="" /></b>
        </i>
      ))}
    </>
  );
};

// Keeps the last wild night on the board until it has faded out.
export const useWildNight = (wild: WildMagic | null) => {
  const [shown, setShown] = useState(wild);
  if (wild && wild !== shown) setShown(wild);

  useEffect(() => {
    if (wild) return;
    const timer = setTimeout(() => setShown(null), FADE_MS);
    return () => clearTimeout(timer);
  }, [wild]);

  // The sky is drawn outside the board, and makes room for the big moon.
  useLayoutEffect(() => {
    if (wild) document.body.dataset.wild = wild;
    return () => { delete document.body.dataset.wild; };
  }, [wild]);

  return { shown, isLeaving: !wild };
};

interface WildNightProps extends ReturnType<typeof useWildNight> {
  // Behind the panels, or in front of them but under cards and words.
  isFar?: boolean;
}

const WildNight: React.FC<WildNightProps> = ({ shown, isLeaving, isFar }) => shown && (
  <div key={shown} className={`ww-wild ww-wild-${shown} ${isLeaving ? 'leaving' : ''}`}>
    {shown === 'full-moon' && (isFar
      ? <><div className="ww-moonlight" /><div className="ww-moon-path"><div className="ww-full-moon"><img src={painted('moon-full')} alt="" /></div></div></>
      : <Moths />)}
    {shown === 'meteors' && <>{isFar && <div className="ww-aurora" />}<Meteors isFar={isFar} /></>}
    {shown === 'fireworks' && <Fireworks count={isFar ? 6 : 3} seed={isFar ? 0 : 500} />}
  </div>
);

export default WildNight;
