import type { Trick, TrickMove } from '../../profile/growth';
import { circleSvg } from '../Flair/circle';
import { painted } from '../ui/painted';

// The tricks that familiars learn. They are played straight on the drawing, on top of its breathing and swaying,
// so that nothing jumps when one starts or ends.

interface Actor {
  familiar: HTMLElement;
  head: Element | null;
  shadow: Element | null;
  limbs: SVGElement[];
  // In front of the familiar and behind it. Everything in them is gone when the trick ends.
  front: HTMLElement;
  back: HTMLElement;
  width: number;
  iris: string;
  props: string[];
  run: (element: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => void;
}

const SMOOTH = 'cubic-bezier(0.45, 0, 0.55, 1)';
const RISE = 'cubic-bezier(0.2, 0.6, 0.4, 1)';
const FALL = 'cubic-bezier(0.6, 0, 0.8, 0.4)';

const add = (layer: HTMLElement, element: HTMLElement, size: number) => {
  element.classList.add('trick-prop');
  element.style.width = `${size}px`;
  layer.append(element);
  return element;
};

const addPicture = (layer: HTMLElement, name: string, size: number) => {
  const picture = document.createElement('img');
  picture.src = painted(name) ?? '';
  picture.alt = '';
  return add(layer, picture, size);
};

// Places the middle of a prop, in parts of the width of the familiar, from the middle of it.
const at = (width: number, x: number, y: number, rest = '') => `translate(-50%, -50%) translate(${(x * width).toFixed(1)}px, ${(y * width).toFixed(1)}px) ${rest}`;

// Sends pictures out from the middle.
const scatter = ({ front, width, props, run }: Actor, { count, delay = 0, duration = 1100, reach = 0.6, size = 0.2, rise = 0.1 }: { count: number; delay?: number; duration?: number; reach?: number; size?: number; rise?: number }) => {
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + 0.5) / count) * 2 * Math.PI;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    run(addPicture(front, props[index % props.length], width * size), [
      { transform: at(width, x * 0.1, y * 0.1, 'scale(0.2)'), opacity: 0 },
      { transform: at(width, x * reach * 0.6, y * reach * 0.6, 'scale(1.1) rotate(30deg)'), opacity: 1, offset: 0.35 },
      { transform: at(width, x * reach, y * reach - rise, 'scale(0.5) rotate(110deg)'), opacity: 0 },
    ], { duration, delay, easing: 'ease-out' });
  }
};

// Leans the head back, as all of them look to the right or straight ahead.
const lookUp = ({ head, run }: Actor, duration: number) => {
  if (!head) return;
  run(head, [
    { transform: 'rotate(0deg)', easing: SMOOTH },
    { transform: 'rotate(4deg)', offset: 0.1, easing: SMOOTH },
    { transform: 'rotate(-17deg)', offset: 0.28, easing: SMOOTH },
    { transform: 'rotate(-14deg)', offset: 0.5, easing: SMOOTH },
    { transform: 'rotate(-17deg)', offset: 0.76, easing: SMOOTH },
    { transform: 'rotate(0deg)' },
  ], { duration });
};

// The shadow is part of the drawing, so it would fly along.
const liftOff = ({ shadow, run }: Actor, duration: number) => {
  if (shadow) run(shadow, [{ opacity: 0, offset: 0.3 }, { opacity: 0, offset: 0.72 }], { duration, composite: 'replace' });
};

const floatNotes = ({ front, width, props, run }: Actor, count: number, duration: number) => {
  for (let index = 0; index < count; index += 1) {
    const side = index % 2 ? 1 : -1;
    const x = 0.12 + side * 0.16;
    run(addPicture(front, props[index % props.length], width * 0.17), [
      { transform: at(width, x * 0.6, -0.3, 'scale(0.4)'), opacity: 0 },
      { transform: at(width, x + side * 0.05, -0.48, `scale(1) rotate(${side * 10}deg)`), opacity: 1, offset: 0.3 },
      { transform: at(width, x + side * 0.16, -0.8, `scale(0.9) rotate(${side * -14}deg)`), opacity: 0 },
    ], { duration: duration * 0.5, delay: duration * (0.18 + (index * 0.4) / count), easing: 'ease-out' });
  }
};

const flap = ({ limbs, run }: Actor, duration: number, beats: number, angle: number) => limbs.forEach(limb => {
  const direction = Math.sign(parseFloat(limb.style.getPropertyValue('--swing'))) || 1;
  run(limb, Array.from({ length: beats * 2 + 1 }, (_, index) => ({ transform: `rotate(${index % 2 ? direction * angle : 0}deg)`, easing: SMOOTH })), { duration });
});

// A magic circle or a picture that grows behind the familiar.
const riseBehind = ({ width, run }: Actor, element: HTMLElement, duration: number, y: number, spin = 0) => run(element, [
  { transform: at(width, 0, y + 0.25, 'scale(0.2)'), opacity: 0, easing: RISE },
  { transform: at(width, 0, y, `scale(1) rotate(${spin * 0.3}deg)`), opacity: 1, offset: 0.25, easing: 'linear' },
  { transform: at(width, 0, y, `scale(1.03) rotate(${spin * 0.8}deg)`), opacity: 1, offset: 0.8, easing: 'ease-in' },
  { transform: at(width, 0, y, `scale(1.25) rotate(${spin}deg)`), opacity: 0 },
], { duration });

const addCircle = ({ back, width, iris }: Actor) => {
  const circle = add(back, document.createElement('span'), width * 1.15);
  circle.classList.add('trick-circle');
  circle.style.color = iris;
  circle.innerHTML = circleSvg([]);
  return circle;
};

const hoverUp = (actor: Actor, duration: number, height: number) => {
  liftOff(actor, duration);
  actor.run(actor.familiar, [
    { transform: 'translateY(0) scale(1, 1)', easing: SMOOTH },
    { transform: 'translateY(0) scale(1.05, 0.93)', offset: 0.09, easing: RISE },
    { transform: `translateY(${-height}%) scale(1, 1)`, offset: 0.32, easing: SMOOTH },
    { transform: `translateY(${-height * 0.82}%) scale(1, 1)`, offset: 0.5, easing: SMOOTH },
    { transform: `translateY(${-height}%) scale(1, 1)`, offset: 0.68, easing: SMOOTH },
    { transform: 'translateY(0) scale(1.03, 0.96)', offset: 0.92, easing: 'ease-out' },
    { transform: 'translateY(0) scale(1, 1)' },
  ], { duration });
};

const MOVES: Record<TrickMove, { duration: number; play: (actor: Actor, duration: number) => void }> = {
  bow: {
    duration: 1500,
    play: ({ familiar, head, run }, duration) => {
      run(familiar, [
        { transform: 'scale(1, 1) skewX(0deg)', easing: SMOOTH },
        { transform: 'scale(0.96, 1.05) skewX(3deg)', offset: 0.18, easing: SMOOTH },
        { transform: 'scale(1.1, 0.84) skewX(-9deg)', offset: 0.45, easing: SMOOTH },
        { transform: 'scale(1.1, 0.85) skewX(-8deg)', offset: 0.65, easing: SMOOTH },
        { transform: 'scale(1, 1) skewX(0deg)' },
      ], { duration });
      if (head) run(head, [
        { transform: 'rotate(0deg)', easing: SMOOTH },
        { transform: 'rotate(-6deg)', offset: 0.18, easing: SMOOTH },
        { transform: 'rotate(14deg)', offset: 0.48, easing: SMOOTH },
        { transform: 'rotate(12deg)', offset: 0.65, easing: SMOOTH },
        { transform: 'rotate(0deg)' },
      ], { duration });
    },
  },
  leap: {
    duration: 1500,
    play: (actor, duration) => {
      actor.run(actor.familiar, [
        { transform: 'translate(0, 0) rotate(0deg) scale(1, 1)', easing: SMOOTH },
        { transform: 'translate(-3%, 0) rotate(-2deg) scale(1.1, 0.84)', offset: 0.24, easing: RISE },
        { transform: 'translate(0, -42%) rotate(-7deg) scale(0.95, 1.07)', offset: 0.5, easing: FALL },
        { transform: 'translate(0, 0) rotate(3deg) scale(1.08, 0.88)', offset: 0.74, easing: 'ease-out' },
        { transform: 'translate(0, 0) rotate(0deg) scale(0.98, 1.03)', offset: 0.88, easing: SMOOTH },
        { transform: 'translate(0, 0) rotate(0deg) scale(1, 1)' },
      ], { duration });
      liftOff(actor, duration);
      flap(actor, duration, 2, 12);
    },
  },
  spin: {
    duration: 1500,
    play: (actor, duration) => {
      liftOff(actor, duration);
      actor.run(actor.familiar, [
        { transform: 'perspective(900px) translateY(0) rotateY(0deg) scale(1, 1)', easing: SMOOTH },
        { transform: 'perspective(900px) translateY(0) rotateY(-14deg) scale(1.04, 0.94)', offset: 0.14, easing: SMOOTH },
        { transform: 'perspective(900px) translateY(-9%) rotateY(360deg) scale(1, 1)', offset: 0.5, easing: SMOOTH },
        { transform: 'perspective(900px) translateY(0) rotateY(720deg) scale(1.04, 0.95)', offset: 0.88, easing: 'ease-out' },
        { transform: 'perspective(900px) translateY(0) rotateY(720deg) scale(1, 1)' },
      ], { duration });
    },
  },
  flip: {
    duration: 1500,
    play: (actor, duration) => {
      liftOff(actor, duration);
      actor.run(actor.familiar, [
        { transform: 'translateY(0) rotate(0deg) translateY(0) scale(1, 1)', easing: SMOOTH },
        { transform: 'translateY(0) rotate(0deg) translateY(0) scale(1.09, 0.84)', offset: 0.22, easing: RISE },
        { transform: 'translateY(-92%) rotate(-180deg) translateY(50%) scale(1, 1)', offset: 0.5, easing: FALL },
        { transform: 'translateY(0) rotate(-360deg) translateY(0) scale(1.07, 0.88)', offset: 0.78, easing: 'ease-out' },
        { transform: 'translateY(0) rotate(-360deg) translateY(0) scale(1, 1)' },
      ], { duration });
    },
  },
  juggle: {
    duration: 2800,
    play: ({ front, head, width, props, run }, duration) => {
      const STEPS = 24;
      const LOOPS = 2;
      for (let index = 0; index < 3; index += 1) {
        const frames = Array.from({ length: STEPS + 1 }, (_, step) => {
          const part = step / STEPS;
          const angle = Math.PI / 2 + (index / 3 + part * LOOPS) * 2 * Math.PI;
          const isEnd = part < 0.08 || part > 0.92;
          return { transform: at(width, Math.cos(angle) * 0.42, -0.34 + Math.sin(angle) * 0.24, `scale(${isEnd ? 0.3 : 1}) rotate(${part * 360}deg)`), opacity: step === 0 || step === STEPS ? 0 : 1 };
        });
        run(addPicture(front, props[index % props.length], width * 0.2), frames, { duration });
      }
      if (head) run(head, Array.from({ length: 13 }, (_, step) => ({ transform: `rotate(${step === 0 || step === 12 ? 0 : step % 2 ? -7 : 5}deg)`, easing: SMOOTH })), { duration });
    },
  },
  sing: {
    duration: 2200,
    play: (actor, duration) => {
      lookUp(actor, duration);
      floatNotes(actor, 4, duration);
    },
  },
  hover: {
    duration: 2400,
    play: (actor, duration) => {
      hoverUp(actor, duration, 24);
      flap(actor, duration, 7, 17);
    },
  },
  sway: {
    duration: 2800,
    play: (actor, duration) => {
      const { familiar, head, run } = actor;
      const lean = [0, 7, -7, 7, -7, 0];
      run(familiar, lean.map(angle => ({ transform: `skewX(${angle}deg)`, easing: SMOOTH })), { duration });
      if (head) run(head, lean.map(angle => ({ transform: `rotate(${angle * 1.4}deg)`, easing: SMOOTH })), { duration });
      floatNotes(actor, 4, duration);
    },
  },
  vanish: {
    duration: 2400,
    play: (actor, duration) => {
      actor.run(actor.familiar, [
        { transform: 'scale(1, 1)', opacity: 1, easing: SMOOTH },
        { transform: 'scale(1.06, 0.92)', opacity: 1, offset: 0.12, easing: 'ease-in' },
        { transform: 'scale(0.7, 1.2)', opacity: 0, offset: 0.26 },
        { transform: 'scale(0.7, 1.2)', opacity: 0, offset: 0.6, easing: RISE },
        { transform: 'scale(1.07, 0.95)', opacity: 1, offset: 0.76, easing: SMOOTH },
        { transform: 'scale(1, 1)', opacity: 1 },
      ], { duration, composite: 'replace' });
      scatter(actor, { count: 7, delay: duration * 0.12, size: 0.3, reach: 0.5 });
      scatter(actor, { count: 7, delay: duration * 0.54, size: 0.3, reach: 0.5 });
    },
  },
  summon: {
    duration: 3000,
    play: (actor, duration) => {
      riseBehind(actor, addCircle(actor), duration, -0.05, 240);
      hoverUp(actor, duration, 13);
      flap(actor, duration, 4, 9);
      scatter(actor, { count: 8, delay: duration * 0.22, duration: 1500, reach: 0.7 });
    },
  },
  transmute: {
    duration: 3000,
    play: (actor, duration) => {
      const { familiar, run } = actor;
      run(familiar, [{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }], { duration, easing: SMOOTH, composite: 'replace' });
      hoverUp(actor, duration, 7);
      scatter(actor, { count: 6, delay: duration * 0.12, duration: 1500, size: 0.24 });
      scatter(actor, { count: 6, delay: duration * 0.45, duration: 1500, size: 0.24 });
    },
  },
  bloom: {
    duration: 3200,
    play: (actor, duration) => {
      const { back, width, props, run } = actor;
      const COUNT = 11;
      for (let index = 0; index < COUNT; index += 1) {
        const angle = Math.PI * (1 + index / (COUNT - 1));
        const x = Math.cos(angle) * 0.56;
        const y = 0.28 + Math.sin(angle) * 0.72;
        run(addPicture(back, props[0], width * (index % 2 ? 0.2 : 0.27)), [
          { transform: at(width, x, y, 'scale(0) rotate(-90deg)'), opacity: 1, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' },
          { transform: at(width, x, y, 'scale(1) rotate(0deg)'), opacity: 1, offset: 0.25, easing: SMOOTH },
          { transform: at(width, x, y, 'scale(1.06) rotate(12deg)'), opacity: 1, offset: 0.65, easing: 'ease-in' },
          { transform: at(width, x * 1.15, y + 0.25, 'scale(0.6) rotate(80deg)'), opacity: 0 },
        ], { duration: duration * 0.8, delay: (index * duration * 0.2) / COUNT });
      }
      hoverUp(actor, duration, 12);
      flap(actor, duration, 5, 12);
      scatter({ ...actor, props: props.slice(1) }, { count: 5, delay: duration * 0.35, duration: 1700, reach: 0.65, size: 0.17, rise: 0.25 });
    },
  },
  moon: {
    duration: 3400,
    play: (actor, duration) => {
      riseBehind(actor, addPicture(actor.back, 'moon-full', actor.width * 0.95), duration, -0.22);
      lookUp(actor, duration);
      scatter(actor, { count: 7, delay: duration * 0.35, duration: 1700, reach: 0.65, rise: 0.25 });
    },
  },
  rebirth: {
    duration: 3400,
    play: (actor, duration) => {
      const { familiar, front, width, props, run } = actor;
      liftOff(actor, duration);
      run(familiar, [
        { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)', easing: 'ease-in' },
        { transform: 'scale(1.03)', opacity: 1, filter: 'brightness(1.7)', offset: 0.18, easing: 'ease-in' },
        { transform: 'scale(0.25)', opacity: 0, filter: 'brightness(2)', offset: 0.36 },
        { transform: 'scale(0.25)', opacity: 0, filter: 'brightness(2)', offset: 0.56, easing: RISE },
        { transform: 'translateY(-16%) scale(1.07)', opacity: 1, filter: 'brightness(1.4)', offset: 0.76, easing: SMOOTH },
        { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' },
      ], { duration, composite: 'replace' });
      flap(actor, duration, 6, 13);
      for (let index = 0; index < 5; index += 1) {
        const x = (index - 2) * 0.15;
        const height = 0.34 - Math.abs(index - 2) * 0.05;
        run(addPicture(front, props[0], width * 0.24), [
          { transform: at(width, x, height, 'scale(0.1)'), opacity: 0, easing: RISE },
          { transform: at(width, x, height - 0.12, 'scale(1.3, 1.5)'), opacity: 1, offset: 0.3, easing: SMOOTH },
          { transform: at(width, x * 0.6, height, 'scale(0.6)'), opacity: 1, offset: 0.65, easing: RISE },
          { transform: at(width, x * 1.4, height - 0.4, 'scale(0.3)'), opacity: 0 },
        ], { duration: duration * 0.75, delay: duration * 0.06 + index * 40 });
      }
      scatter({ ...actor, props: props.slice(1) }, { count: 9, delay: duration * 0.56, duration: 1300, reach: 0.75 });
    },
  },
};

export const TRICK_MS = Math.max(...Object.values(MOVES).map(({ duration }) => duration));

// Returns what stops it early.
export const performTrick = (companion: HTMLElement, trick: Trick, iris: string): (() => void) => {
  const familiar = companion.querySelector<HTMLElement>('.companion-familiar');
  if (!familiar || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const layer = (side: string) => {
    const element = document.createElement('span');
    element.className = `companion-trick ${side}`;
    element.setAttribute('aria-hidden', 'true');
    companion.append(element);
    return element;
  };
  const front = layer('front');
  const back = layer('back');
  const running: Animation[] = [];
  // Awake for as long as it lasts, even when it was napping.
  companion.classList.add('performing');
  const { duration, play } = MOVES[trick.move];
  play({
    familiar,
    head: familiar.querySelector('.familiar-head'),
    shadow: familiar.querySelector('.familiar-shadow'),
    limbs: [...familiar.querySelectorAll<SVGElement>('.familiar-limb')],
    front,
    back,
    width: familiar.offsetWidth,
    iris,
    props: trick.props ?? [],
    run: (element, frames, options) => {
      // Props wait unseen for their turn. The familiar itself keeps moving as usual.
      const isProp = element.classList.contains('trick-prop');
      running.push(element.animate(frames, isProp ? { fill: 'both', ...options } : { composite: 'add', ...options }));
    },
  }, duration);
  const stop = () => {
    running.forEach(animation => animation.cancel());
    front.remove();
    back.remove();
    if (!companion.querySelector('.companion-trick')) companion.classList.remove('performing');
  };
  // Some props fly on for a moment after the familiar is done.
  Promise.all(running.map(animation => animation.finished)).then(stop, () => {});
  return stop;
};
