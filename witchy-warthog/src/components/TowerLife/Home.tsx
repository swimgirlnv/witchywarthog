import React, { useLayoutEffect, useRef } from 'react';
import type { Wizard } from '../../contexts/GameStateContext';
import { wizardFace } from './face';
import './TowerLife.css';

const EDGE = 4;
// The tail stays clear of the round corner.
const TAIL_EDGE = 18;

// It hangs over the player's own cards, and never past the edge of their area.
const Bubble: React.FC<{ line: string }> = ({ line }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bubble = ref.current;
    const area = bubble?.closest('.ww-tableau')?.getBoundingClientRect();
    const card = bubble?.parentElement;
    if (!bubble || !area || !card) return;
    const spot = card.getBoundingClientRect();
    // The face, or the picture on the wizard's own card.
    const mouth = (card.querySelector('.tower-tenant') ?? card).getBoundingClientRect();
    const middle = mouth.left + mouth.width / 2;
    const wanted = middle - bubble.offsetWidth / 2;
    const left = Math.max(area.left + EDGE, Math.min(wanted, area.right - bubble.offsetWidth - EDGE));
    bubble.style.left = `${left - spot.left}px`;
    bubble.style.setProperty('--tail', `${Math.min(middle - left, bubble.offsetWidth - TAIL_EDGE)}px`);
  }, [line]);
  // Only for fun, so it isn't read out over what matters.
  return <span ref={ref} className="tower-bubble" aria-hidden="true">{line}</span>;
};

interface Props {
  // Looks out of the tower on this card.
  tenant?: Wizard;
  line?: string;
  isAsleep?: boolean;
  onPoke?: () => void;
  children: React.ReactNode;
}

// A tower or wizard card with somebody in it.
const Home: React.FC<Props> = ({ tenant, line, isAsleep = false, onPoke, children }) => {
  const face = tenant && <img src={wizardFace(tenant)} alt="" />;
  return (
    <div className={`tower-home ${line ? 'talking' : ''} ${isAsleep ? 'asleep' : ''}`}>
      {children}
      {tenant && (onPoke
        ? <button type="button" className="tower-tenant" aria-label={`Poke ${tenant.name}`} onClick={onPoke}>{face}</button>
        : <span className="tower-tenant">{face}</span>)}
      {isAsleep && <span className="tower-snore" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>}
      {line && <Bubble key={line} line={line} />}
    </div>
  );
};

export default Home;
