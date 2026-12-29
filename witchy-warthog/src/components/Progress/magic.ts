import type { Moment } from '../../progress';
import { art } from '../ui/art';
import { schoolColor } from '../ui/gameInfo';
import './Magic.css';

// Short effects that fly over the board. They live outside React, so playing one never redraws the board,
// and each removes itself when it is done.

const SPARK_MS = 550;
const FLIGHT_MS = 700;
const CIRCLE_MS = 1500;
const BURST_MS = 750;
export const BETWEEN_MOMENTS_MS = 450;
const STARS = 10;
const GOLD = '#f0c040';
const CARD = { width: 92, height: 128 };

export const findAnchor = (anchor: string) => document.querySelector(`[data-progress="${CSS.escape(anchor)}"]`);

const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Point { x: number; y: number }

const keepOnScreen = ({ x, y }: Point): Point => ({
  x: Math.max(30, Math.min(x, window.innerWidth - 30)),
  y: Math.max(30, Math.min(y, window.innerHeight - 30)),
});

const middleOf = (element: Element): Point => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

const middleOfPlayer = (playerId: string): Point | null => {
  const area = findAnchor(`player-${playerId}`);
  if (!area) return null;
  const { left, top, width } = area.getBoundingClientRect();
  // Near the top, because a player's own area can be taller than the screen.
  return { x: left + width / 2, y: top + 30 };
};

const play = (element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => {
  element.classList.add('ww-magic');
  element.setAttribute('aria-hidden', 'true');
  document.body.append(element);
  const animation = element.animate(frames, { fill: 'both', ...options });
  animation.onfinish = () => element.remove();
  animation.oncancel = () => element.remove();
};

const move = ({ x, y }: Point, rest = '') => `translate(${x}px, ${y}px) translate(-50%, -50%) ${rest}`;

const make = (className: string, text = '') => {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return element;
};

// Passes a spark from the player who finished to the player who is next.
export const passSpark = (fromId: string, toId: string) => {
  const from = middleOfPlayer(fromId);
  const to = middleOfPlayer(toId);
  if (!from || !to || prefersLessMotion()) return;
  const spark = make('ww-spark');
  // In the color of the kingdom that passes it on. The player's own area takes its color from the page.
  const glow = getComputedStyle(findAnchor(`player-${fromId}`)!).getPropertyValue('--kingdom-glow');
  if (glow) spark.style.setProperty('--spark', glow);
  play(spark, [
    { transform: move(keepOnScreen(from), 'scale(0.5)') },
    { transform: move(keepOnScreen(to), 'scale(1.3)') },
  ], { duration: SPARK_MS, easing: 'ease-in-out' });
};

const burst = (center: Point, color: string, delay = 0) => {
  for (let index = 0; index < STARS; index += 1) {
    const angle = (index / STARS) * 2 * Math.PI;
    const reach = 45 + Math.random() * 45;
    const star = make('ww-star', index % 2 ? '✦' : '★');
    star.style.color = color;
    play(star, [
      { transform: move(center, 'scale(0.2)'), opacity: 0 },
      { transform: move(center, 'scale(1)'), opacity: 1, offset: 0.15 },
      { transform: move({ x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach }, 'scale(0.4) rotate(160deg)'), opacity: 0 },
    ], { duration: BURST_MS, delay, easing: 'ease-out' });
  }
};

// Stars fly off the edges of something the player just pressed, in front of any window.
export const sparkleAround = (element: Element, stars: number) => {
  if (prefersLessMotion()) return;
  const { width, height } = element.getBoundingClientRect();
  const { x, y } = middleOf(element);
  const glow = getComputedStyle(element).getPropertyValue('--kingdom-glow') || GOLD;
  for (let index = 0; index < stars; index += 1) {
    const angle = ((index + Math.random() * 0.6) / stars) * 2 * Math.PI;
    const at = (out: number) => ({ x: x + Math.cos(angle) * (width / 2 + out), y: y + Math.sin(angle) * (height / 2 + out) });
    const star = make('ww-star ww-star-front', '✦');
    star.style.color = index % 2 ? GOLD : glow;
    play(star, [
      { transform: move(at(-12), 'scale(0.2)'), opacity: 0 },
      { transform: move(at(8), 'scale(1.3)'), opacity: 1, offset: 0.25 },
      { transform: move(at(50 + Math.random() * 35), 'scale(0.4) rotate(160deg)'), opacity: 0 },
    ], { duration: BURST_MS, easing: 'ease-out' });
  }
};

// In the order that Tableau shows them.
const GROUPS = ['wizards', 'towers', 'familiars', 'spells'];

const flyCard = (moment: Extract<Moment, { kind: 'take' }>, isOwn: boolean, delay: number) => {
  const { deck, card, slot, playerId, fromPlayerId } = moment;
  const heading = findAnchor(`deck-${deck}`);
  const offered = heading?.closest('.ww-station')?.querySelectorAll('.ww-card')[slot];
  const from = fromPlayerId ? middleOfPlayer(fromPlayerId) : (offered ?? heading) && middleOf((offered ?? heading)!);
  const group = isOwn ? findAnchor(`player-${playerId}`)?.querySelectorAll('.ww-group')[GROUPS.indexOf(deck)] : null;
  const landed = group && [...group.querySelectorAll('.ww-card')].pop();
  const to = landed ? middleOf(landed) : middleOfPlayer(playerId);
  if (!from || !to) return;

  const color = schoolColor(card.power.name);
  const face = make('ww-flying-card');
  face.style.borderColor = color;
  face.style.width = `${CARD.width}px`;
  face.style.height = `${CARD.height}px`;
  const picture = document.createElement('img');
  picture.src = art(card.image || card.power.image);
  picture.alt = '';
  face.append(picture, make('ww-flying-name', card.name));

  const start = keepOnScreen(from);
  const end = keepOnScreen(to);
  const top = { x: (start.x + end.x) / 2, y: Math.max(CARD.height / 2, Math.min(start.y, end.y) - 50) };
  play(face, [
    { transform: move(start, 'scale(1)'), opacity: 1 },
    { transform: move(top, 'scale(1.25) rotate(-6deg)'), opacity: 1, offset: 0.45 },
    { transform: move(end, 'scale(0.45) rotate(4deg)'), opacity: 0.2 },
  ], { duration: FLIGHT_MS, delay, easing: 'ease-in-out', fill: delay ? 'forwards' : 'both' });
  burst(end, color, delay + FLIGHT_MS - 80);
};

// A seven-pointed star in a circle, one point for each school.
export const STAR_POINTS = Array.from({ length: 7 }, (_, step) => {
  const angle = ((step * 3) % 7) / 7 * 2 * Math.PI - Math.PI / 2;
  return `${(100 + 78 * Math.cos(angle)).toFixed(1)},${(100 + 78 * Math.sin(angle)).toFixed(1)}`;
}).join(' ');
const CIRCLE = `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="78"/><circle cx="100" cy="100" r="34"/><polygon points="${STAR_POINTS}"/></svg>`;

const castCircle = ({ playerId, spell }: Extract<Moment, { kind: 'cast' }>, isOwn: boolean, delay: number) => {
  const at = middleOfPlayer(playerId);
  if (!at) return;
  // Your own appears over your area, with room for the whole circle.
  const center = isOwn ? { x: at.x, y: Math.min(at.y + 90, window.innerHeight - 170) } : { x: at.x, y: Math.max(at.y, 100) };
  const color = schoolColor(spell.power.name);
  const size = isOwn ? 300 : 190;
  const circle = make('ww-cast-circle');
  circle.innerHTML = CIRCLE;
  circle.style.setProperty('--school', color);
  circle.style.width = `${size}px`;
  circle.style.height = `${size}px`;
  play(circle, [
    { transform: move(center, 'scale(0.2) rotate(-120deg)'), opacity: 0 },
    { transform: move(center, 'scale(1) rotate(0deg)'), opacity: 1, offset: 0.3 },
    { transform: move(center, 'scale(1.05) rotate(50deg)'), opacity: 1, offset: 0.75 },
    { transform: move(center, 'scale(1.5) rotate(90deg)'), opacity: 0 },
  ], { duration: CIRCLE_MS, delay, easing: 'ease-out' });
  const name = make('ww-cast-name', spell.name);
  name.style.background = color;
  play(name, [
    { transform: move(center, 'scale(0.7)'), opacity: 0 },
    { transform: move(center, 'scale(1)'), opacity: 1, offset: 0.25 },
    { transform: move(center, 'scale(1)'), opacity: 1, offset: 0.8 },
    { transform: move(center, 'scale(1.1)'), opacity: 0 },
  ], { duration: CIRCLE_MS, delay });
  burst(center, color, delay + CIRCLE_MS * 0.3);
};

const claimAchievement = ({ id, playerId }: Extract<Moment, { kind: 'achievement' }>, delay: number) => {
  const tile = findAnchor(`achievement-${id}`);
  const to = middleOfPlayer(playerId);
  if (!tile || !to) return;
  const from = keepOnScreen(middleOf(tile));
  burst(from, GOLD, delay);
  play(make('ww-medal', '🏅'), [
    { transform: move(from, 'scale(0.4)'), opacity: 0 },
    { transform: move(from, 'scale(1.8)'), opacity: 1, offset: 0.3 },
    { transform: move(keepOnScreen(to), 'scale(0.9)'), opacity: 1 },
  ], { duration: 1000, delay, easing: 'ease-in-out' });
};

// Returns how long it takes until the last one is well under way.
export const playMoments = (moments: Moment[], viewerId: string | null): number => {
  if (prefersLessMotion()) return 0;
  moments.forEach((moment, index) => {
    const delay = index * BETWEEN_MOMENTS_MS;
    const isOwn = moment.playerId === viewerId;
    if (moment.kind === 'take') flyCard(moment, isOwn, delay);
    if (moment.kind === 'cast') castCircle(moment, isOwn, delay);
    if (moment.kind === 'achievement') claimAchievement(moment, delay);
  });
  return moments.length * BETWEEN_MOMENTS_MS + 500;
};
