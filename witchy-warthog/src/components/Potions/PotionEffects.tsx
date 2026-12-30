import React, { useEffect, useRef } from 'react';
import { isKnownSlow } from '../LivingBoard/LivingBoard';
import { painted } from '../ui/painted';
import { useAuthUser } from '../../profile/hooks';
import { useActivePotion, useSharedDrink } from './activePotion';
import './Potions.css';

// What the potion that was drunk does, on every page. Nothing here ever takes a click.
// The frog cursor, the odd wizards, the jelly buttons and the old photograph are only styles, in Potions.css.

type Burst = (layer: HTMLElement, x: number, y: number, isTouch: boolean) => void;

const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (low: number, high: number) => low + Math.random() * (high - low);

interface Bit {
  size: number;
  picture?: string;
  text?: string;
  color?: string;
  duration: number;
  frames: Keyframe[];
}

// Enough for quick clicking. More are left out.
const MOST_BITS = 60;

const show = (layer: HTMLElement, x: number, y: number, { size, picture, text, color, duration, frames }: Bit) => {
  if (layer.childElementCount >= MOST_BITS) return;
  const bit = document.createElement(picture ? 'img' : 'i');
  if (picture) (bit as HTMLImageElement).src = painted(picture) ?? '';
  if (text) bit.textContent = text;
  bit.style.cssText = `left:${x}px;top:${y}px;${text ? '' : `width:${size}px;margin:${-size / 2}px;`}${color ? `height:${size}px;border-radius:50%;background:${color};` : ''}`;
  layer.append(bit);
  // For less motion it only fades where it is.
  bit.animate(wantsLessMotion() ? [{ opacity: 1 }, { opacity: 0 }] : frames, { duration, easing: 'ease-out', fill: 'both' })
    .finished.catch(() => {}).then(() => bit.remove());
};

const times = (count: number, act: (index: number) => void) => Array.from({ length: wantsLessMotion() ? 1 : count }, (_, index) => act(index));

const RAINBOW = ['#ff5a5a', '#ff9d3c', '#ffe14d', '#6fe070', '#4cc3ff', '#a77bff'];

// On each click or tap. Phones have no cursor, so the ones about the cursor show something here.
const BURSTS: Record<string, Burst> = {
  frog: (layer, x, y, isTouch) => {
    if (!isTouch) return;
    show(layer, x, y, { size: 54, picture: 'frog-tongue', duration: 900, frames: [
      { transform: 'translate(46px, 46px) scale(0.6)', opacity: 0 },
      { transform: 'translate(30px, 6px) scale(1.15)', opacity: 1, offset: 0.25 },
      { transform: 'translate(22px, 22px) scale(1)', opacity: 1, offset: 0.4 },
      { transform: 'translate(22px, 22px) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate(60px, 50px) scale(0.6)', opacity: 0 },
    ] });
  },
  paws: (layer, x, y, isTouch) => {
    if (isTouch) show(layer, x, y, { size: 34, picture: 'paw-print', duration: 1500, frames: [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.12 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }] });
  },
  rainbow: (layer, x, y, isTouch) => {
    if (isTouch) RAINBOW.forEach((color, index) => {
      const angle = Math.PI * (1.1 + index * 0.16);
      show(layer, x, y, { size: 13, color, duration: 800, frames: [{ transform: 'scale(0.4)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * 52}px, ${Math.sin(angle) * 52}px) scale(1)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(angle) * 58}px, ${Math.sin(angle) * 58 + 24}px) scale(0.3)`, opacity: 0 }] });
    });
  },
  bubbles: (layer, x, y) => times(7, () => {
    const across = between(-50, 50);
    const up = between(90, 200);
    show(layer, x + between(-12, 12), y, { size: between(14, 38), picture: 'cast-bubble-green', duration: between(1100, 2000), frames: [
      { transform: 'scale(0.2)', opacity: 0 },
      { transform: `translate(${across * 0.4}px, ${-up * 0.3}px) scale(1)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${across}px, ${-up}px) scale(1)`, opacity: 1, offset: 0.92 },
      { transform: `translate(${across}px, ${-up}px) scale(1.5)`, opacity: 0 },
    ] });
  }),
  coins: (layer, x, y) => times(6, () => {
    const across = between(-90, 90);
    const up = between(50, 110);
    show(layer, x, y, { size: between(18, 28), picture: 'cast-coin-gold', duration: between(800, 1200), frames: [
      { transform: 'scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
      { transform: `translate(${across * 0.6}px, ${-up}px) scaleX(-1)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
      { transform: `translate(${across}px, 130px) scaleX(1)`, opacity: 0 },
    ] });
  }),
  hiccup: (layer, x, y) => {
    const isLeft = x > window.innerWidth / 2;
    const turn = isLeft ? 'scaleX(-1) rotate(-24deg)' : 'rotate(-24deg)';
    const side = isLeft ? -1 : 1;
    show(layer, x, y, { size: 62, picture: 'cast-fire-ball', duration: 700, frames: [
      { transform: `${turn} scale(0.2)`, opacity: 0 },
      { transform: `translate(${side * 34}px, -16px) ${turn} scale(1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${side * 78}px, -36px) ${turn} scale(0.5)`, opacity: 0 },
    ] });
    show(layer, x, y, { size: 0, text: 'Hic!', duration: 1000, frames: [
      { transform: 'translate(-50%, -20px) scale(0.5)', opacity: 0 },
      { transform: 'translate(-50%, -48px) scale(1.1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%, -52px) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%, -66px) scale(1)', opacity: 0 },
    ] });
  },
};

interface Print { step: number; lasts: number; count: number }

// What a mouse leaves behind. Each one is used again in turn.
const TRAILS: Record<string, Print> = {
  paws: { step: 44, lasts: 1700, count: 14 },
  rainbow: { step: 13, lasts: 800, count: 60 },
};

const Trail: React.FC<{ id: string }> = ({ id }) => {
  const layer = useRef<HTMLDivElement>(null);
  const { step, lasts, count } = TRAILS[id];
  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    let next = 0;
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || isKnownSlow()) return;
      const { clientX: x, clientY: y } = event;
      const distance = last ? Math.hypot(x - last.x, y - last.y) : Infinity;
      if (distance < step) return;
      if (last) {
        const angle = Math.atan2(y - last.y, x - last.x);
        // The paws go left, right, left. The rainbow has no gaps, however fast it is drawn.
        const aside = id === 'paws' ? (next % 2 ? 9 : -9) : 0;
        const stretch = id === 'rainbow' ? Math.min(distance, 300) / step + 0.15 : 1;
        const [atX, atY] = id === 'rainbow' ? [(x + last.x) / 2, (y + last.y) / 2] : [last.x, last.y];
        const print = layer.current!.children[next % count] as HTMLElement;
        const transform = `translate(${atX - Math.sin(angle) * aside}px, ${atY + Math.cos(angle) * aside}px) rotate(${angle}rad) scaleX(${stretch})`;
        print.animate([{ transform, opacity: 0.9 }, { transform, opacity: 0.8, offset: 0.4 }, { transform, opacity: 0 }], { duration: lasts });
        next += 1;
      }
      last = { x, y };
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, [id, step, lasts, count]);
  return <div ref={layer} className={`potion-trail potion-trail-${id}`}>{Array.from({ length: count }, (_, index) => <i key={index} />)}</div>;
};

// How quickly each one catches up, from 0 to 1.
const FOLLOWERS: Record<string, { picture: string; speed: number }[]> = {
  ghost: [{ picture: 'hexed-ghost', speed: 0.05 }],
  butterflies: [0.07, 0.05, 0.035].map(speed => ({ picture: 'cast-butterfly-pink', speed })),
};

const Followers: React.FC<{ id: string }> = ({ id }) => {
  const layer = useRef<HTMLDivElement>(null);
  const followers = FOLLOWERS[id];
  useEffect(() => {
    const isCalm = wantsLessMotion();
    const target = { x: window.innerWidth * 0.8, y: window.innerHeight * 0.7 };
    const places = followers.map(() => ({ ...target }));
    let frame = 0;
    const move = () => {
      let isMoving = false;
      followers.forEach(({ speed }, index) => {
        const place = places[index];
        const pace = isCalm ? 1 : speed;
        place.x += (target.x - place.x) * pace;
        place.y += (target.y - place.y) * pace;
        if (Math.hypot(target.x - place.x, target.y - place.y) > 0.5) isMoving = true;
        const element = layer.current!.children[index] as HTMLElement;
        element.style.transform = `translate(${place.x}px, ${place.y}px)`;
        element.classList.toggle('facing-left', target.x < place.x - 4);
      });
      // Rests as soon as they have all arrived.
      frame = isMoving ? requestAnimationFrame(move) : 0;
    };
    const follow = (event: MouseEvent) => {
      if (event instanceof PointerEvent && event.type === 'pointermove' && event.pointerType !== 'mouse') return;
      if (event.type === 'click' && event.detail === 0) return;
      target.x = event.clientX;
      target.y = event.clientY;
      if (!frame) frame = requestAnimationFrame(move);
    };
    move();
    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('click', follow, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('click', follow, true);
    };
  }, [followers]);
  return (
    <div ref={layer} className={`potion-followers potion-${id}`}>
      {followers.map(({ picture }, index) => <span key={index}><b><img src={painted(picture)} alt="" /></b></span>)}
    </div>
  );
};

const Bursts: React.FC<{ id: string }> = ({ id }) => {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      // A click from the keyboard has no place.
      if (event.detail === 0 || !layer.current) return;
      BURSTS[id](layer.current, event.clientX, event.clientY, (event as PointerEvent).pointerType === 'touch');
    };
    window.addEventListener('click', handleClick, true);
    return () => window.removeEventListener('click', handleClick, true);
  }, [id]);
  return <div ref={layer} className="potion-bits" />;
};

const PotionEffects: React.FC = () => {
  useSharedDrink(useAuthUser()?.uid);
  const id = useActivePotion()?.id;

  useEffect(() => {
    if (!id) return undefined;
    document.documentElement.dataset.potion = id;
    return () => { delete document.documentElement.dataset.potion; };
  }, [id]);

  if (!id) return null;
  return (
    <div key={id} className="potion-effects" aria-hidden="true">
      {id in TRAILS && !wantsLessMotion() && <Trail id={id} />}
      {id in FOLLOWERS && <Followers id={id} />}
      {id in BURSTS && <Bursts id={id} />}
    </div>
  );
};

export default PotionEffects;
