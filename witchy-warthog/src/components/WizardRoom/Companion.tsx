import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import FamiliarDrawing from './FamiliarDrawing';
import LivingFamiliar, { type Attention } from './LivingFamiliar';
import { cardPicture } from './cardPictures';
import './WizardRoom.css';

const NAP_AFTER_MS = 9000;
// How far away the cursor has to be before the familiar looks all the way to the side.
const FULL_LOOK_PX = 320;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

// Watches the cursor, and falls asleep when nothing has moved for a while.
// It changes the element directly, so that the page isn't drawn again with every move.
const useAttention = (ref: React.RefObject<HTMLElement>) => {
  const attention = useRef<Attention>({ x: 0, y: 0, isNapping: false, petted: -Infinity });
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let napTimer = 0;
    let frame = 0;

    const setNapping = (isNapping: boolean) => {
      attention.current.isNapping = isNapping;
      ref.current?.classList.toggle('napping', isNapping);
    };
    const stayAwake = () => {
      setNapping(false);
      window.clearTimeout(napTimer);
      napTimer = window.setTimeout(() => setNapping(true), NAP_AFTER_MS);
    };
    const handlePointer = ({ clientX, clientY }: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = ref.current;
        if (!element) return;
        stayAwake();
        const box = element.getBoundingClientRect();
        const x = clamp((clientX - box.left - box.width / 2) / FULL_LOOK_PX);
        const y = clamp((clientY - box.top - box.height / 2) / FULL_LOOK_PX);
        Object.assign(attention.current, { x, y });
        element.style.setProperty('--look-x', x.toFixed(2));
        element.style.setProperty('--look-y', y.toFixed(2));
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
  }, [ref]);
  return attention;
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
  // Hops for joy whenever this number changes.
  cheers?: number;
}

// As wide as --companion-size, if something around it sets that.
const Companion: React.FC<Props> = ({ companion, cheers = 0 }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const familiar = useRef<HTMLSpanElement>(null);
  // Counts up, so that petting again starts the hearts again.
  const [pets, setPets] = useState(0);
  const attention = useAttention(ref);

  const hop = useCallback(() => {
    attention.current.petted = performance.now();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) familiar.current?.animate(HOP, 700);
  }, [attention]);
  const lastCheers = useRef(cheers);
  useEffect(() => {
    if (lastCheers.current !== cheers) hop();
    lastCheers.current = cheers;
  }, [cheers, hop]);

  const handlePet = () => {
    setPets(pets + 1);
    hop();
  };

  return (
    <button ref={ref} type="button" className="companion" aria-label={`Pet ${companion.name}`} onClick={handlePet}>
      <span ref={familiar} className="companion-familiar">
        {cardPicture(companion.id) ? <LivingFamiliar id={companion.id} attention={attention} /> : <FamiliarDrawing id={companion.id} />}
        {pets > 0 && <span key={pets} className="companion-hearts" aria-hidden="true"><i>♥</i><i>✦</i><i>♥</i></span>}
      </span>
      <span className="companion-snore" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
      <span className="companion-cushion" />
    </button>
  );
};

export default Companion;
