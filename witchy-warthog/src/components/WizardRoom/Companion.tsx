import React, { useEffect, useRef, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import FamiliarDrawing from './FamiliarDrawing';
import './WizardRoom.css';

const NAP_AFTER_MS = 9000;
// How far away the cursor has to be before the familiar looks all the way to the side.
const FULL_LOOK_PX = 320;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

// Watches the cursor, and falls asleep when nothing has moved for a while.
// It changes the element directly, so that the page isn't drawn again with every move.
const useAttention = (ref: React.RefObject<HTMLElement>) => {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let napTimer = 0;
    let frame = 0;

    const stayAwake = () => {
      ref.current?.classList.remove('napping');
      window.clearTimeout(napTimer);
      napTimer = window.setTimeout(() => ref.current?.classList.add('napping'), NAP_AFTER_MS);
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
  }, [ref]);
};

const Companion: React.FC<{ companion: CompanionInfo }> = ({ companion }) => {
  const ref = useRef<HTMLButtonElement>(null);
  // Counts up, so that petting again starts the hop again.
  const [pets, setPets] = useState(0);
  useAttention(ref);
  return (
    <button ref={ref} type="button" className="companion" aria-label={`Pet ${companion.name}`} onClick={() => setPets(pets + 1)}>
      <span key={pets} className={`companion-familiar ${pets ? 'petted' : ''}`}>
        <FamiliarDrawing id={companion.id} />
        {pets > 0 && <span className="companion-hearts" aria-hidden="true"><i>♥</i><i>✦</i><i>♥</i></span>}
      </span>
      <span className="companion-snore" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
      <span className="companion-cushion" />
    </button>
  );
};

export default Companion;
