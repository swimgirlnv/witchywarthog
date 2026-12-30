import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import { GOLD_CUSHION_LEVEL, stageAt, tricksAt, type Trick } from '../../profile/growth';
import type { Outfit } from '../../profile/outfit';
import MagicStar from '../Flair/MagicStar';
import FamiliarDrawing from './FamiliarDrawing';
import { POSES } from './poses';
import { performTrick } from './tricks';
import './WizardRoom.css';

const NAP_AFTER_MS = 9000;
// How far away the cursor has to be before the familiar looks all the way to the side.
const FULL_LOOK_PX = 320;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

// Watches the cursor, and falls asleep when nothing has moved for a while, unless isAsleep decides that.
// It changes the element directly, so that the page isn't drawn again with every move.
const useAttention = (ref: React.RefObject<HTMLElement>, isAsleep?: boolean) => {
  useEffect(() => {
    const setNapping = (isNapping: boolean) => ref.current?.classList.toggle('napping', isNapping);
    if (isAsleep !== undefined) setNapping(isAsleep);
    if (isAsleep || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let napTimer = 0;
    let frame = 0;

    const stayAwake = () => {
      setNapping(false);
      window.clearTimeout(napTimer);
      if (isAsleep === undefined) napTimer = window.setTimeout(() => setNapping(true), NAP_AFTER_MS);
    };
    const handlePointer = ({ clientX, clientY }: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = ref.current;
        if (!element) return;
        stayAwake();
        const box = element.getBoundingClientRect();
        element.style.setProperty('--look-x', clamp((clientX - box.left - box.width / 2) / FULL_LOOK_PX).toFixed(2));
        element.style.setProperty('--look-y', clamp((clientY - box.top - box.height / 2) / FULL_LOOK_PX).toFixed(2));
      });
    };

    stayAwake();
    window.addEventListener('pointermove', handlePointer, { passive: true });
    window.addEventListener('pointerdown', handlePointer, { passive: true });
    return () => {
      window.clearTimeout(napTimer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', handlePointer);
      window.removeEventListener('pointerdown', handlePointer);
    };
  }, [ref, isAsleep]);
};

const HOP: Keyframe[] = [
  { transform: 'none', easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
  { transform: 'scale(1.05, 0.94)', offset: 0.16, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
  { transform: 'translateY(-15px) scale(0.97, 1.04)', offset: 0.46, easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)' },
  { transform: 'scale(1.05, 0.94)', offset: 0.74, easing: 'ease-out' },
  { transform: 'none' },
];

interface Props {
  companion: CompanionInfo;
  // How far it has grown, see profile/growth.ts.
  level: number;
  // What it wears, from wornOutfit.
  outfit?: Outfit;
  // Hops for joy whenever this number changes.
  cheers?: number;
  // Performs it whenever the count changes.
  show?: { trick: Trick; count: number };
  // Left out, it dozes off when the cursor rests.
  isAsleep?: boolean;
  // Only to look at, such as someone else's.
  isStill?: boolean;
  // Something better to do than petting when it is pressed.
  onAsk?: () => void;
}

// As wide as --companion-size, if something around it sets that.
const Companion: React.FC<Props> = ({ companion, level, outfit, cheers = 0, show, isAsleep, isStill = false, onAsk }) => {
  const ref = useRef<HTMLElement>(null);
  const familiar = useRef<HTMLSpanElement>(null);
  // Counts up, so that petting again starts the hearts again.
  const [pets, setPets] = useState(0);
  useAttention(ref, isAsleep);

  const hop = useCallback(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) familiar.current?.animate(HOP, 700);
  }, []);
  const lastCheers = useRef(cheers);
  useEffect(() => {
    if (lastCheers.current !== cheers) hop();
    lastCheers.current = cheers;
  }, [cheers, hop]);

  const stopTrick = useRef(() => {});
  const perform = useCallback((trick: Trick) => {
    stopTrick.current();
    if (ref.current) stopTrick.current = performTrick(ref.current, trick, POSES[companion.id].eyes.iris);
  }, [companion.id]);
  useEffect(() => () => stopTrick.current(), []);
  const lastShown = useRef(0);
  useEffect(() => {
    if (show && show.count !== lastShown.current) perform(show.trick);
    lastShown.current = show?.count ?? 0;
  }, [perform, show]);

  // Goes through everything it has learned, one trick at a time.
  const tricks = tricksAt(companion.id, level);
  const handlePet = () => {
    setPets(pets + 1);
    if (tricks.length > 0) perform(tricks[pets % tricks.length]);
    else hop();
  };

  const handleAsk = () => {
    hop();
    onAsk?.();
  };

  const inside = (
    <>
      {stageAt(level).hasHalo && <span className="companion-halo" style={{ color: POSES[companion.id].eyes.iris }}><MagicStar colors={[]} /></span>}
      <span ref={familiar} className="companion-familiar">
        <FamiliarDrawing id={companion.id} level={level} outfit={outfit} />
        {pets > 0 && <span key={pets} className="companion-hearts" aria-hidden="true"><i>♥</i><i>✦</i><i>♥</i></span>}
      </span>
      <span className="companion-snore" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
      <span className={`companion-cushion ${level >= GOLD_CUSHION_LEVEL ? 'golden' : ''}`} />
      {onAsk && <span className="companion-ask" aria-hidden="true">?</span>}
    </>
  );
  if (isStill) return <span ref={ref} className="companion" role="img" aria-label={companion.name}>{inside}</span>;
  return (
    <button ref={ref as React.RefObject<HTMLButtonElement>} type="button" className="companion" aria-label={onAsk ? `Ask ${companion.name} for a hint` : `Pet ${companion.name}`} onClick={onAsk ? handleAsk : handlePet}>{inside}</button>
  );
};

export default Companion;
