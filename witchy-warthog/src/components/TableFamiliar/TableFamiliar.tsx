import React, { useEffect, useRef } from 'react';
import type { Companion } from '../../profile/familiars';
import { useBoardInView } from '../Progress/useBoardInView';
import { sparkleAround } from '../Progress/magic';
import FamiliarDrawing from '../WizardRoom/FamiliarDrawing';
import './TableFamiliar.css';

// The familiar crouches before it jumps, and lands softly.
const jump = (height: number, start: number, end: number): Keyframe[] => {
  const at = (part: number) => start + (end - start) * part;
  return [
    { offset: at(0), transform: 'none', easing: 'ease-out' },
    { offset: at(0.2), transform: 'scale(1.07, 0.9)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
    { offset: at(0.5), transform: `translateY(-${height}%) scale(0.96, 1.05)`, easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' },
    { offset: at(0.8), transform: 'scale(1.06, 0.93)', easing: 'ease-out' },
    { offset: at(1), transform: 'none' },
  ];
};
const PERK_UP = { frames: jump(12, 0, 1), duration: 650 };
const HOPS = { frames: [...jump(30, 0, 0.55), ...jump(18, 0.55, 1).slice(1)], duration: 1250 };
const SPARKLES = 8;

interface Props {
  familiar: Companion;
  // It dozes until it is this player's turn.
  isAwake: boolean;
  points: number;
  // Only your own can be petted.
  isOwn?: boolean;
}

// A player's familiar beside their part of the board. It perks up when their turn starts, and hops when they score.
const TableFamiliar: React.FC<Props> = ({ familiar, isAwake, points, isOwn = false }) => {
  const seat = useRef<HTMLElement | null>(null);
  const body = useRef<HTMLSpanElement>(null);
  const last = useRef({ isAwake, points });
  const whenBoardInView = useBoardInView();

  const leap = ({ frames, duration }: typeof HOPS) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    body.current?.getAnimations().forEach(animation => animation.cancel());
    body.current?.animate(frames, { duration });
  };

  useEffect(() => {
    const scored = points > last.current.points;
    const wokeUp = isAwake && !last.current.isAwake;
    last.current = { isAwake, points };
    // A window often covers the board while points come in.
    if (scored) {
      whenBoardInView(() => {
        leap(HOPS);
        if (seat.current) sparkleAround(seat.current, SPARKLES);
      }, Infinity);
    } else if (wokeUp) leap(PERK_UP);
  }, [isAwake, points, whenBoardInView]);

  const className = `companion table-familiar ${isOwn ? 'own' : ''} ${isAwake ? '' : 'napping'}`;
  const inside = (
    <>
      <span ref={body} className="companion-familiar"><FamiliarDrawing id={familiar.id} /></span>
      <span className="companion-snore" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
      <span className="companion-cushion" />
    </>
  );
  return isOwn ? (
    <button ref={element => { seat.current = element; }} type="button" className={className} aria-label={`Pet ${familiar.name}`} onClick={() => leap(PERK_UP)}>{inside}</button>
  ) : (
    <span ref={element => { seat.current = element; }} className={className} role="img" aria-label={familiar.name}>{inside}</span>
  );
};

export default TableFamiliar;
