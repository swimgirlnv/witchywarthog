import { WILD } from '../../cardLists/schools';
import type { Moment } from '../../progress';
import { PLAIN_FLAIR, type Flair } from '../../profile/flair';
import type { Reaction, TableReaction } from '../../reactions';
import { playSound } from '../../sound/sound';
import type { Flairs } from '../Flair/FlairContext';
import { circleSvg } from '../Flair/circle';
import { kingdomTint } from '../Kingdom/kingdom';
import { art, CARD_BACKS } from '../ui/art';
import { iconPicture, type IconName } from '../ui/Icon';
import { schoolColor } from '../ui/gameInfo';
import { CAST_MS, playSchoolEffect, STAGE_SIZE } from './schoolEffects';
import './Magic.css';

// Short effects that fly over the board. They live outside React, so playing one never redraws the board,
// and each removes itself when it is done.

const SPARK_MS = 550;
const FLIGHT_MS = 700;
const BURST_MS = 750;
export const BETWEEN_MOMENTS_MS = 450;
const BUBBLE_MS = 3000;
const TOSSED_BITS = 5;
const MOST_FLOATERS = 14;
const FLOATER_ROOM = 60;
const FLOAT_MS = 2400;
// Below the sounds of the game itself.
const REACTION_VOLUME = 0.7;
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

const makePicture = (className: string, name: IconName) => {
  const picture = document.createElement('img');
  picture.className = className;
  picture.src = iconPicture(name);
  picture.alt = '';
  return picture;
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

const DECK_BACKS = { wizards: CARD_BACKS.wizard, towers: CARD_BACKS.tower, familiars: CARD_BACKS.familiar, spells: CARD_BACKS.spell };

const flyCard = (moment: Extract<Moment, { kind: 'take' }>, isOwn: boolean, { cardBack }: Flair, delay: number) => {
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
  const timing: KeyframeAnimationOptions = { duration: FLIGHT_MS, delay, easing: 'ease-in-out', fill: delay ? 'forwards' : 'both' };
  // A card back that the player has earned turns up as the card lands.
  const showsBack = Boolean(cardBack.filter);
  const turn = (degrees: number) => (showsBack ? ` perspective(700px) rotateY(${degrees}deg)` : '');
  if (showsBack) {
    const back = document.createElement('img');
    back.className = 'ww-flying-back';
    back.src = DECK_BACKS[deck];
    back.alt = '';
    back.style.filter = cardBack.filter!;
    face.append(back);
    // Swaps when the card is edge on, halfway through the turn.
    back.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1, offset: 0.61 }, { opacity: 1 }], { ...timing, fill: 'both' });
  }
  play(face, [
    { transform: move(start, `scale(1)${turn(0)}`), opacity: 1 },
    { transform: move(top, `scale(1.25) rotate(-6deg)${turn(0)}`), opacity: 1, offset: 0.45 },
    ...(showsBack ? [{ transform: move({ x: (top.x + end.x) / 2, y: (top.y + end.y) / 2 }, `scale(0.95)${turn(180)}`), opacity: 1, offset: 0.76 }] : []),
    { transform: move(end, `scale(0.45) rotate(4deg)${turn(180)}`), opacity: 0.2 },
  ], timing);
  burst(end, color, delay + FLIGHT_MS - 80);
};

const castSpell = ({ playerId, spell }: Extract<Moment, { kind: 'cast' }>, isOwn: boolean, { circle: { colors } }: Flair, delay: number) => {
  const at = middleOfPlayer(playerId);
  if (!at) return;
  // Your own appears over your area, above the notice that your turn is done.
  const center = isOwn ? { x: at.x, y: Math.max(170, Math.min(at.y + 90, window.innerHeight - 350)) } : { x: at.x, y: Math.max(at.y, 100) };
  const school = spell.power.name;
  const color = schoolColor(school);
  const size = isOwn ? STAGE_SIZE : 190;
  const circle = make('ww-cast-circle');
  circle.innerHTML = circleSvg(colors);
  if (colors.length > 0) circle.style.boxShadow = `0 0 34px 6px ${colors[0]}`;
  circle.style.setProperty('--school', color);
  const stage = make('ww-cast-stage');
  stage.append(circle);
  const place = { transform: move(center, `scale(${size / STAGE_SIZE})`) };
  const start = () => {
    play(stage, [place, place], { duration: CAST_MS });
    circle.animate([
      { transform: 'scale(0.2) rotate(-120deg)', opacity: 0, easing: 'ease-out' },
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.2 },
      { transform: 'scale(1.05) rotate(60deg)', opacity: 1, offset: 0.82 },
      { transform: 'scale(1.4) rotate(90deg)', opacity: 0 },
    ], { duration: CAST_MS, fill: 'both' });
    playSchoolEffect(school, stage);
    const name = make('ww-cast-name', spell.name);
    name.style.background = color;
    // Where it doesn't cover what the spell brings.
    const label = { x: center.x, y: center.y + (school === WILD.name ? 0 : size * 0.36) };
    play(name, [
      { transform: move(label, 'scale(0.7)'), opacity: 0 },
      { transform: move(label, 'scale(1)'), opacity: 1, offset: 0.16 },
      { transform: move(label, 'scale(1)'), opacity: 1, offset: 0.85 },
      { transform: move(label, 'scale(1.1)'), opacity: 0 },
    ], { duration: CAST_MS });
  };
  if (delay > 0) setTimeout(start, delay);
  else start();
};

const claimAchievement = ({ id, playerId }: Extract<Moment, { kind: 'achievement' }>, delay: number) => {
  const tile = findAnchor(`achievement-${id}`);
  const to = middleOfPlayer(playerId);
  if (!tile || !to) return;
  const from = keepOnScreen(middleOf(tile));
  burst(from, GOLD, delay);
  play(makePicture('ww-medal', 'medal'), [
    { transform: move(from, 'scale(0.4)'), opacity: 0 },
    { transform: move(from, 'scale(1.8)'), opacity: 1, offset: 0.3 },
    { transform: move(keepOnScreen(to), 'scale(0.9)'), opacity: 1 },
  ], { duration: 1000, delay, easing: 'ease-in-out' });
};

interface TossedReaction { reaction: Reaction; fromId: string; toId: string; fromName?: string; text: string; delay: number }

const hasRoomUnder = ({ y }: Point) => y + 100 < window.innerHeight;

const showBubble = (
  { reaction, fromName, text }: { reaction: Reaction | TableReaction; fromName?: string; text: string }, near: Point, delay: number,
) => {
  const bubble = make('ww-reaction');
  const shout = document.createElement('strong');
  shout.append(makePicture('ww-icon', reaction.icon), ` ${reaction.shout}`);
  bubble.append(shout, text);
  const { 'data-kingdom': kingdom, style } = kingdomTint(fromName);
  if (kingdom) bubble.dataset.kingdom = kingdom;
  Object.entries(style ?? {}).forEach(([key, value]) => bubble.style.setProperty(key, value));
  // Clear of the sides, and above or below the player, whichever has room.
  const at = {
    x: Math.max(125, Math.min(near.x, window.innerWidth - 125)),
    y: near.y + (hasRoomUnder(near) ? 75 : -75),
  };
  play(bubble, [
    { transform: move(at, prefersLessMotion() ? '' : 'scale(0.6)'), opacity: 0 },
    { transform: move(at), opacity: 1, offset: 0.08 },
    { transform: move(at), opacity: 1, offset: 0.9 },
    { transform: move(at), opacity: 0 },
  ], { duration: BUBBLE_MS, delay });
};

// A sparkle showers, a hex spins and drops toads, and a cackle shakes. Then a bubble says who did it.
export const playReaction = ({ reaction, fromId, toId, fromName, text, delay }: TossedReaction) => {
  const from = middleOfPlayer(fromId);
  const to = middleOfPlayer(toId);
  if (!from || !to) return;
  const start = keepOnScreen(from);
  const end = keepOnScreen(to);
  const hasRoomBelow = hasRoomUnder(end);
  const isCalm = prefersLessMotion();
  const landsAt = isCalm ? delay : delay + FLIGHT_MS;

  if (!isCalm) {
    const top = { x: (start.x + end.x) / 2, y: Math.max(40, Math.min(start.y, end.y) - 60) };
    const spin = reaction.kind === 'hex' ? 720 : 0;
    play(makePicture('ww-tossed', reaction.icon), [
      { transform: move(start, 'scale(0.4)'), opacity: 0 },
      { transform: move(top, `scale(1.5) rotate(${spin / 2}deg)`), opacity: 1, offset: 0.5 },
      { transform: move(end, `scale(1) rotate(${spin}deg)`), opacity: 1 },
    ], { duration: FLIGHT_MS, delay, easing: 'ease-in-out' });
    if (reaction.kind === 'cackle') {
      const shake = [-14, 14, -10, 10, -5, 0].map(angle => ({ transform: move(end, `scale(1.4) rotate(${angle}deg)`), opacity: 1 }));
      play(makePicture('ww-tossed', reaction.icon), [...shake, { transform: move(end, 'scale(1.8)'), opacity: 0 }],
        { duration: 1000, delay: landsAt, fill: 'forwards' });
    } else {
      burst(end, GOLD, landsAt);
      for (let index = 0; index < TOSSED_BITS; index += 1) {
        const side = (index - (TOSSED_BITS - 1) / 2) * 34;
        play(makePicture('ww-tossed-bit', reaction.icon), [
          { transform: move(end, 'scale(0.4)'), opacity: 0 },
          { transform: move({ x: end.x + side * 0.7, y: end.y - 40 }, 'scale(1.2)'), opacity: 1, offset: 0.35 },
          { transform: move({ x: end.x + side, y: end.y + (hasRoomBelow ? 70 : 10) }, `scale(0.9) rotate(${side}deg)`), opacity: 0 },
        ], { duration: 1200, delay: landsAt, easing: 'ease-out' });
      }
    }
  }

  showBubble({ reaction, fromName, text }, end, landsAt);
  playSound(reaction.kind, REACTION_VOLUME, landsAt);
};

// Rises in front of the whole page, for everyone at once, and says who sent it.
export const playTableReaction = ({ reaction, fromId, fromName, text, delay }: Omit<TossedReaction, 'reaction' | 'toId'> & { reaction: TableReaction }) => {
  if (!prefersLessMotion()) {
    const floaters = Math.min(MOST_FLOATERS, Math.ceil(window.innerWidth / FLOATER_ROOM));
    for (let index = 0; index < floaters; index += 1) {
      const x = ((index + 0.2 + Math.random() * 0.6) / floaters) * window.innerWidth;
      const drift = (Math.random() - 0.5) * 120;
      const top = window.innerHeight * (0.1 + Math.random() * 0.4);
      const size = 0.8 + Math.random() * 0.7;
      play(makePicture('ww-floating', reaction.icon), [
        { transform: move({ x, y: window.innerHeight + 40 }, `scale(${size}) rotate(${-drift / 4}deg)`), opacity: 1 },
        { transform: move({ x: x + drift, y: window.innerHeight * 0.65 }, `scale(${size}) rotate(${drift / 4}deg)`), opacity: 1, offset: 0.5 },
        { transform: move({ x, y: top }, `scale(${size * 1.2}) rotate(${-drift / 4}deg)`), opacity: 0 },
      ], { duration: FLOAT_MS, delay: delay + Math.random() * 500, easing: 'ease-out' });
    }
  }
  // The final scores have no place for each player.
  const from = middleOfPlayer(fromId) ?? { x: window.innerWidth / 2, y: window.innerHeight / 3 };
  showBubble({ reaction, fromName, text }, keepOnScreen(from), delay);
  playSound(reaction.kind, REACTION_VOLUME, delay);
};

// Returns how long it takes until the last one is well under way.
export const playMoments = (moments: Moment[], viewerId: string | null, flairs: Flairs): number => {
  if (prefersLessMotion()) return 0;
  moments.forEach((moment, index) => {
    const delay = index * BETWEEN_MOMENTS_MS;
    const isOwn = moment.playerId === viewerId;
    const flair = flairs[moment.playerId] ?? PLAIN_FLAIR;
    if (moment.kind === 'take') flyCard(moment, isOwn, flair, delay);
    if (moment.kind === 'cast') castSpell(moment, isOwn, flair, delay);
    if (moment.kind === 'achievement') claimAchievement(moment, delay);
  });
  return Math.max(0, ...moments.map(({ kind }, index) =>
    index * BETWEEN_MOMENTS_MS + (kind === 'cast' ? CAST_MS - 300 : BETWEEN_MOMENTS_MS + 500)));
};
