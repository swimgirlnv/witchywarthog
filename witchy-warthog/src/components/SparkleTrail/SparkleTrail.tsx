import React, { useEffect, useRef, useState } from 'react';
import { flairOf } from '../../profile/flair';
import { useAuthUser, usePlayerCard } from '../../profile/hooks';
import { isKnownSlow } from '../LivingBoard/LivingBoard';
import './SparkleTrail.css';

// The most that can be seen at once. They are used in turn, so nothing is ever added to the page.
const SPARKLES = 18;
const STEP_PX = 26;
const LASTS_MS = 750;

// The color of a circle that follows the kingdom, and lavender outside a game.
const KINGDOM_COLOR = ['var(--kingdom-glow, #d8c8ff)'];

const Trail: React.FC<{ colors: string[] }> = ({ colors }) => {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    let next = 0;

    const sparkle = (x: number, y: number) => {
      const star = layer.current!.children[next % SPARKLES] as HTMLElement;
      star.style.color = colors[next % colors.length];
      next += 1;
      const driftX = (Math.random() - 0.5) * 26;
      const driftY = 8 + Math.random() * 20;
      const size = 0.7 + Math.random() * 0.6;
      star.animate([
        { opacity: 0, transform: `translate(${x}px, ${y}px) scale(0.2)` },
        { opacity: 0.85, transform: `translate(${x + driftX * 0.3}px, ${y + driftY * 0.2}px) scale(${size}) rotate(30deg)`, offset: 0.2 },
        { opacity: 0, transform: `translate(${x + driftX}px, ${y + driftY}px) scale(0.1) rotate(120deg)` },
      ], { duration: LASTS_MS, easing: 'ease-out' });
    };

    const handleMove = (event: PointerEvent) => {
      // Not while pressing, which is how text is selected and scroll bars are dragged.
      if (event.pointerType !== 'mouse' || event.buttons !== 0 || isKnownSlow()) {
        last = null;
        return;
      }
      const { clientX: x, clientY: y } = event;
      if (last && Math.hypot(x - last.x, y - last.y) < STEP_PX) return;
      if (last && !(event.target as Element).closest?.('input, textarea')) {
        // Around where the cursor was, so that what it points at stays clear.
        sparkle(last.x + (Math.random() - 0.5) * 10, last.y + (Math.random() - 0.5) * 10);
      }
      last = { x, y };
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, [colors]);

  return (
    <div ref={layer} className="sparkle-trail" aria-hidden="true">
      {Array.from({ length: SPARKLES }, (_, index) => <i key={index} />)}
    </div>
  );
};

const MyTrail: React.FC<{ uid: string }> = ({ uid }) => {
  const { card } = usePlayerCard(uid);
  const colors = card?.profile ? flairOf(card.profile, card.stats).circle.colors : [];
  return <Trail colors={colors.length > 0 ? colors : KINGDOM_COLOR} />;
};

const WANTS_TRAIL = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

// Stardust in the color of the player's magic circle, for people with a mouse who don't mind motion.
const SparkleTrail: React.FC = () => {
  const user = useAuthUser();
  const [isWanted, setIsWanted] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(WANTS_TRAIL);
    const update = () => setIsWanted(query.matches);
    // Waits for the first movement, so that it never slows down opening the page.
    window.addEventListener('pointermove', update, { once: true, passive: true });
    query.addEventListener('change', update);
    return () => {
      window.removeEventListener('pointermove', update);
      query.removeEventListener('change', update);
    };
  }, []);

  if (!isWanted) return null;
  return user ? <MyTrail uid={user.uid} /> : <Trail colors={KINGDOM_COLOR} />;
};

export default SparkleTrail;
