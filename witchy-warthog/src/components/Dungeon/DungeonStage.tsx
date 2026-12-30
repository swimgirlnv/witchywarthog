import React, { useEffect, useLayoutEffect, useRef } from 'react';
import type { DungeonCard, MonsterKind } from '../../contexts/GameStateContext';
import { art } from '../ui/art';
import Icon from '../ui/Icon';
import { painted } from '../ui/painted';
import { isCalm, type Run } from './useRun';
import './Dungeon.css';

// What watches from the dark: which eyes, where in percent, how large, and when they blink.
// The first ones are there from the start, and each card wakes another pair.
const EYES: [name: string, x: number, y: number, size: number, blink: number][] = [
  ['sly', 5, 24, 54, 0], ['round', 94, 66, 46, 1.7], ['many', 93, 17, 60, 3.1], ['lone', 5, 78, 48, 2.3],
  ['round', 9, 9, 34, 4.2], ['sly', 80, 93, 50, 0.9], ['many', 24, 92, 52, 2.8], ['sly', 84, 6, 38, 3.7],
  ['lone', 96, 42, 36, 1.2], ['round', 4, 52, 32, 3.4], ['sly', 52, 95, 44, 2], ['lone', 66, 88, 32, 4.6],
];
const EYES_AT_FIRST = 3;

export const Eyes: React.FC<{ awake: number }> = ({ awake }) => (
  <div className="ww-eyes" aria-hidden="true">
    {EYES.map(([name, x, y, size, blink], index) => (
      <span key={`${name}-${x}`} className={index < awake ? 'awake' : ''} style={{ left: `${x}%`, top: `${y}%`, width: size, transitionDelay: `${(index % 4) * 0.12}s` }}>
        <img src={painted(`eyes-${name}`)} alt="" style={{ animationDelay: `${-blink}s`, animationDuration: `${4.3 + (index % 3)}s` }} />
      </span>
    ))}
  </div>
);

export const Hearts: React.FC<{ hits: number; maxHits: number }> = ({ hits, maxHits }) => (
  <span className="ww-hearts" role="img" aria-label={`${hits} of ${maxHits} hits taken`}>
    {Array.from({ length: maxHits }, (_, index) => (
      <i key={index} className={index < hits ? 'hit' : ''}><Icon name={index < hits ? 'broken' : 'heart'} /></i>
    ))}
  </span>
);

const LUNGES: Record<MonsterKind, string> = { Goblinoid: 'pounce', Undead: 'rise', Giant: 'stomp', 'Dungeon Denizen': 'swoop' };

// Leaps out of the card at whoever is looking. The pictures have no background, so it works for any of them.
const Beast: React.FC<{ card: DungeonCard }> = ({ card }) => {
  const isBlocked = (card.hits ?? 0) === 0;
  return (
    <span className={`ww-beast ${isBlocked ? 'blocked' : ''}`} aria-hidden="true">
      <img className={card.monsterKind ? LUNGES[card.monsterKind] : 'pounce'} src={art(card.image)} alt="" />
      {isBlocked ? <i className="ww-ward" /> : card.type === 'monster' && <img className="ww-claws" src={painted('claws-marks')} alt="" />}
    </span>
  );
};

interface DungeonStageProps {
  run: Run;
  outcome: (card: DungeonCard) => string;
  isSmall?: boolean;
  children?: React.ReactNode;
}

// The cards of a trip through the dungeon, lit by a torch that goes from one to the next.
const DungeonStage: React.FC<DungeonStageProps> = ({ run, outcome, isSmall = false, children }) => {
  const { cards, fresh, isShown, end } = run;
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Holds the torch beside the newest card, also when the cards move over.
  useLayoutEffect(() => {
    const area = stage.current;
    if (!area) return undefined;
    const holdTorch = () => {
      const card = list.current?.lastElementChild as HTMLElement | null | undefined;
      const x = card ? Math.min(card.offsetLeft + card.offsetWidth, area.clientWidth - (isSmall ? 12 : 20)) : area.clientWidth / 2;
      const y = card ? card.offsetTop + card.offsetHeight * 0.36 : area.clientHeight * 0.4;
      area.style.setProperty('--torch-x', `${x}px`);
      area.style.setProperty('--torch-y', `${y}px`);
    };
    holdTorch();
    const observer = new ResizeObserver(holdTorch);
    observer.observe(area);
    return () => observer.disconnect();
  }, [cards.length, isSmall]);

  // On a phone the cards don't all fit. A rival's trip never moves the page.
  useEffect(() => {
    if (!isSmall) list.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'auto' : 'smooth' });
  }, [cards.length, isSmall]);

  const newest = cards[cards.length - 1];
  const isStruck = isShown && fresh >= 0 && (newest?.hits ?? 0) > 0;
  return (
    <div ref={stage} className={`ww-dungeon-stage ${isSmall ? 'small' : ''} ${end === 'none' ? '' : 'dark'}`}>
      <div className="ww-torch-light" aria-hidden="true" />
      <Eyes awake={end === 'none' ? EYES_AT_FIRST + cards.length : EYES.length} />
      {children}
      {cards.length > 0 && (
        <ul ref={list} className={`ww-dungeon-cards ${isStruck ? 'struck' : ''}`}>
          {cards.map((card, index) => (
            <li key={card.id} className={`${index === cards.length - 1 ? 'lit' : ''} ${index === fresh && !isShown ? 'fresh' : ''}`}>
              <div className="ww-dungeon-turn">
                <div className={`ww-dungeon-card ${(card.hits ?? 0) > 0 ? 'monster' : ''}`} title={isSmall ? card.description : undefined}>
                  <img src={art(card.image)} alt={isSmall ? card.description : ''} />
                  <strong>{outcome(card)}</strong>
                  {!isSmall && <span>{card.description}</span>}
                  {!isSmall && card.monsterKind && <span>{card.monsterKind}</span>}
                </div>
                {index === fresh && !isShown && <img className="ww-dungeon-back" src={painted('dungeon-back')} alt="" />}
              </div>
              {index === fresh && isShown && (card.type === 'monster' || card.type === 'trap') && <Beast card={card} />}
            </li>
          ))}
        </ul>
      )}
      <div className="ww-torch" aria-hidden="true">
        <img src={painted('torch-handle')} alt="" />
        <img className="flame" src={painted('torch-flame')} alt="" />
        <img className="flame heart" src={painted('torch-heart')} alt="" />
        <i />
      </div>
    </div>
  );
};

export default DungeonStage;
