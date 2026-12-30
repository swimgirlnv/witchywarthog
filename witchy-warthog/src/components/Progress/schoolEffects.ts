import { painted } from '../ui/painted';

// What each school of magic looks like when one of its spells is cast. The pieces are drawings in art/painted, and
// the timing follows the sound of the school in src/sound/synth.ts.

export const CAST_MS = 2300;
// Everything below is placed from the middle of a circle this wide. Whoever plays it scales the whole stage.
export const STAGE_SIZE = 300;

interface Frame {
  x?: number;
  y?: number;
  turn?: number;
  scale?: number;
  // Narrows it from side to side, for wings that beat and coins that spin. Below zero it is mirrored.
  flip?: number;
  opacity?: number;
  // When, from 0 to 1.
  at?: number;
}

interface Timing {
  delay?: number;
  duration?: number;
  easing?: string;
  // Put behind the magic circle.
  isBehind?: boolean;
  repeat?: number;
}

const REST = { x: 0, y: 0, turn: 0, scale: 1, flip: 1, opacity: 1 };
const TURN = 2 * Math.PI;

const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const between = (low: number, high: number) => low + Math.random() * (high - low);
const around = (angle: number, reach: number) => ({ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach });
const degrees = (angle: number) => (angle * 360) / TURN;

// A frame leaves out what stays as it was in the one before. The easing is between two frames.
const animate = (element: HTMLElement, frames: Frame[], { delay = 0, duration = CAST_MS - delay, easing = 'ease-out', repeat = 1 }: Timing) => {
  let last = REST;
  element.animate(frames.map(({ at, ...change }) => {
    last = { ...last, ...change };
    const { x, y, turn, scale, flip, opacity } = last;
    return {
      transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale * flip}, ${scale})`,
      opacity,
      easing,
      ...(at === undefined ? {} : { offset: at }),
    };
  }), { delay, duration, iterations: repeat, fill: 'both' });
};

export const PIECES = [
  'cast-swirl-blue', 'cast-swirl-pink', 'cast-swirl-green',
  'cast-spark-gold', 'cast-spark-red', 'cast-spark-pink', 'cast-spark-green', 'cast-spark-blue',
  'dragon-tail', 'dragon-wing', 'dragon-body', 'tower-crystal-blue', 'tower-crystal-purple',
  'cast-fire-ball', 'cast-flame-tall',
  'cast-flask-green', 'cast-bubble-green', 'cast-coin-gold',
  'cast-moon-gold', 'cast-butterfly-pink',
  'cast-vine-green', 'cast-leaf-green', 'cast-leaf-gold', 'cast-blossom-pink',
  'cast-gear-brass', 'cast-gear-copper', 'cast-gear-steel', 'cast-puff-white', 'cast-puff-green',
  'cast-skull-bone', 'cast-ghost-green',
] as const;
type Piece = typeof PIECES[number];

const picture = (piece: Piece, width: number) => {
  const image = document.createElement('img');
  image.src = painted(piece) ?? '';
  image.alt = '';
  image.style.width = `${width}px`;
  return image;
};

const add = (stage: HTMLElement, piece: Piece, width: number, frames: Frame[], timing: Timing = {}) => {
  const image = picture(piece, width);
  if (timing.isBehind) stage.prepend(image);
  else stage.append(image);
  animate(image, frames, timing);
};

// Something that also moves within itself, such as wings that beat while the butterfly flies.
const addGroup = (stage: HTMLElement, frames: Frame[], timing: Timing) => {
  const group = document.createElement('div');
  stage.append(group);
  animate(group, frames, timing);
  return group;
};

type Color = 'gold' | 'red' | 'pink' | 'green' | 'blue';

const sparks = (stage: HTMLElement, colors: Color[], count: number, delay: number, from = { x: 0, y: 0 }) => range(count).forEach(index => {
  const angle = ((index + Math.random() * 0.7) / count) * TURN;
  const near = around(angle, 40);
  const far = around(angle, between(150, 215));
  add(stage, `cast-spark-${colors[index % colors.length]}`, between(20, 38), [
    { ...from, scale: 0.2, opacity: 0 },
    { x: from.x + near.x, y: from.y + near.y, scale: 1, opacity: 1, at: 0.2 },
    { x: from.x + far.x, y: from.y + far.y, scale: 0.3, turn: 160, opacity: 0 },
  ], { delay, duration: 900 });
});

const whirlpool = (stage: HTMLElement, color: 'blue' | 'pink' | 'green', width: number, turn: number) => add(stage, `cast-swirl-${color}`, width, [
  { scale: 0, turn: 0, opacity: 0 },
  { scale: 1, turn: turn * 0.35, opacity: 1, at: 0.25 },
  { turn: turn * 0.85, at: 0.8 },
  { scale: 0, turn, opacity: 0 },
], { easing: 'linear' });

type Effect = (stage: HTMLElement) => void;

// A gate opens and a small dragon flies out of it.
const conjuring: Effect = stage => {
  whirlpool(stage, 'blue', 236, 620);
  ([['tower-crystal-blue', -1], ['tower-crystal-purple', 1], ['tower-crystal-blue', 1], ['tower-crystal-purple', -1]] as const).forEach(([piece, side], index) => {
    const reach = side * between(95, 125) * (index < 2 ? 1 : 0.6);
    add(stage, piece, 46, [
      { scale: 0, opacity: 0 },
      { x: reach * 0.6, y: -95, scale: 1, turn: side * 90, opacity: 1, at: 0.4 },
      { x: reach * 1.25, y: 120, scale: 0.8, turn: side * 250, opacity: 0 },
    ], { delay: 620 + index * 70, duration: 1200, easing: 'ease-in-out' });
  });
  const dragon = addGroup(stage, [
    { scale: 0, y: 10, opacity: 0 },
    { scale: 1.15, y: -30, turn: -6, opacity: 1, at: 0.24 },
    { scale: 1, y: -18, turn: 0, at: 0.6 },
    { x: 20, y: -10, turn: 8, at: 0.7 },
    { x: -230, y: -170, turn: 16, scale: 1.1, opacity: 0 },
  ], { delay: 560, easing: 'ease-in-out' });
  dragon.className = 'ww-cast-dragon';
  const [, wing] = (['dragon-tail', 'dragon-wing', 'dragon-body'] as const).map(part => {
    const image = picture(part, 190);
    dragon.append(image);
    return image;
  });
  wing.animate([{ transform: 'rotate(-14deg)' }, { transform: 'rotate(26deg) scaleY(0.75)' }],
    { duration: 170, iterations: 14, direction: 'alternate', easing: 'ease-in-out' });
  sparks(stage, ['blue', 'gold'], 12, 600);
};

// A fireball strikes, and the circle burns.
const sorcery: Effect = stage => {
  const flames = 11;
  range(flames).forEach(index => {
    const angle = (index / flames) * TURN;
    const at = around(angle, 158);
    add(stage, 'cast-flame-tall', between(62, 84), [
      { ...around(angle, 110), turn: degrees(angle) + 90, scale: 0, opacity: 0 },
      { ...at, scale: 1.2, opacity: 1, at: 0.14 },
      { scale: 0.85, turn: degrees(angle) + 82, at: 0.3 },
      { scale: 1.12, turn: degrees(angle) + 97, at: 0.45 },
      { scale: 0.9, turn: degrees(angle) + 84, at: 0.6 },
      { scale: 1.05, turn: degrees(angle) + 94, at: 0.76 },
      { ...around(angle, 185), scale: 0.2, opacity: 0 },
    ], { delay: 330 + (index % 3) * 45, isBehind: true });
  });
  add(stage, 'cast-fire-ball', 190, [
    { x: -330, y: -230, turn: 35, scale: 0.4, opacity: 0 },
    { x: -250, y: -175, scale: 0.7, opacity: 1, at: 0.2 },
    { x: -20, y: -14, scale: 1.1, at: 0.75 },
    { x: 0, y: 0, scale: 2, opacity: 0 },
  ], { duration: 480, easing: 'ease-in' });
  add(stage, 'cast-flame-tall', 120, [
    { y: 25, scale: 0, opacity: 0 },
    { y: -20, scale: 1.2, opacity: 1, at: 0.18 },
    { scale: 0.95, turn: -5, at: 0.36 },
    { scale: 1.1, turn: 5, at: 0.54 },
    { scale: 0.98, turn: -4, at: 0.72 },
    { y: -50, scale: 0.3, opacity: 0 },
  ], { delay: 360 });
  sparks(stage, ['red', 'gold'], 16, 360);
  // Embers rise until the fire is out.
  range(12).forEach(index => {
    const x = between(-120, 120);
    add(stage, index % 2 ? 'cast-spark-red' : 'cast-spark-gold', between(12, 20), [
      { x, y: between(40, 110), scale: 0.4, opacity: 0 },
      { x: x + between(-20, 20), y: 0, scale: 1, opacity: 1, at: 0.3 },
      { x: x + between(-45, 45), y: between(-210, -130), scale: 0.3, turn: 90, opacity: 0 },
    ], { delay: 500 + index * 75, duration: 950 });
  });
};

// A potion bubbles over, and pours out as gold.
const alchemy: Effect = stage => {
  add(stage, 'cast-flask-green', 122, [
    { y: 30, scale: 0, opacity: 0 },
    { y: -10, scale: 1.1, opacity: 1, at: 0.12 },
    { scale: 1, turn: -7, at: 0.2 },
    { turn: 7, at: 0.27 },
    { turn: -6, at: 0.34 },
    { x: -52, y: -52, turn: 116, at: 0.46 },
    { turn: 124, at: 0.8 },
    { x: -70, y: -70, turn: 60, scale: 0.4, opacity: 0 },
  ], { easing: 'ease-in-out' });
  range(12).forEach(index => {
    const x = between(-14, 14);
    add(stage, 'cast-bubble-green', between(16, 38), [
      { x, y: -85, scale: 0.2, opacity: 0 },
      { x: x + between(-24, 24), y: -125, scale: 1, opacity: 1, at: 0.4 },
      { x: x * 3 + between(-40, 40), y: between(-210, -170), scale: 1.2, opacity: 0 },
    ], { delay: 180 + index * 60, duration: 700 });
  });
  range(16).forEach(index => {
    const x = between(-50, 150);
    const spins = [1, 0.15, 1, 0.15, 1, 0.15];
    add(stage, 'cast-coin-gold', between(28, 42), [
      { x: 16, y: -22, scale: 0.4, opacity: 0 },
      ...spins.map((flip, step) => {
        const t = (step + 1) / 7;
        return { x: 16 + (x - 16) * t, y: -22 - 70 * t + 240 * t * t, scale: 1, flip, opacity: 1, at: t };
      }),
      { x, y: 160, flip: 1, opacity: 0 },
    ], { delay: 980 + index * 38, duration: 720, easing: 'linear' });
  });
  sparks(stage, ['gold', 'green'], 10, 1050);
};

// A sleepy moon over a whirl of pink, with butterflies that dance away.
const enchantment: Effect = stage => {
  whirlpool(stage, 'pink', 250, -400);
  add(stage, 'cast-moon-gold', 104, [
    { y: -110, turn: -40, scale: 0.3, opacity: 0 },
    { y: -14, turn: 14, scale: 1.05, opacity: 1, at: 0.3 },
    { turn: -10, scale: 1, at: 0.52 },
    { turn: 9, at: 0.74 },
    { y: -60, turn: -10, scale: 0.6, opacity: 0 },
  ], { delay: 150, easing: 'ease-in-out' });
  const butterflies = 7;
  range(butterflies).forEach(index => {
    const start = (index / butterflies) * TURN;
    const flight = range(7).map(step => {
      const angle = start + step * 0.42;
      return { ...around(angle, 40 + step * 24), turn: Math.sin(step * 1.7) * 18, scale: Math.min(1, 0.3 + step * 0.3), opacity: step === 0 || step === 6 ? 0 : 1 };
    });
    const butterfly = addGroup(stage, flight, { delay: 220 + index * 75, duration: 1650, easing: 'linear' });
    add(butterfly, 'cast-butterfly-pink', between(48, 68), [{ flip: 1 }, { flip: 0.25 }, { flip: 1 }],
      { duration: between(210, 280), repeat: 9, easing: 'ease-in-out' });
  });
  range(14).forEach(index => {
    const from = around((index / 14) * TURN, between(60, 140));
    add(stage, index % 3 ? 'cast-spark-pink' : 'cast-spark-gold', between(16, 32), [
      { ...from, scale: 0, opacity: 0 },
      { scale: 1, turn: 45, opacity: 1, at: 0.5 },
      { y: from.y - 40, scale: 0, turn: 90, opacity: 0 },
    ], { delay: 200 + index * 90, duration: 700 });
  });
};

// Vines wind around the circle and flower, and the wind takes the leaves.
const druidry: Effect = stage => {
  range(4).forEach(index => {
    // The picture is one quarter of the ring, turned around the middle of the circle.
    const vine = picture('cast-vine-green', 200);
    vine.className = 'ww-cast-vine';
    stage.append(vine);
    const end = index * 90;
    vine.animate([
      { transform: `rotate(${end - 100}deg) scale(0.55)`, opacity: 0, easing: 'ease-out' },
      { transform: `rotate(${end}deg) scale(1)`, opacity: 1, offset: 0.36 },
      { transform: `rotate(${end + 8}deg) scale(1.02)`, opacity: 1, offset: 0.82 },
      { transform: `rotate(${end + 20}deg) scale(1.25)`, opacity: 0 },
    ], { duration: CAST_MS - index * 90, delay: index * 90, fill: 'both' });
  });
  const flower = (width: number, x: number, y: number, delay: number) => add(stage, 'cast-blossom-pink', width, [
    { x, y, scale: 0, turn: -120, opacity: 0 },
    { scale: 1.2, turn: 10, opacity: 1, at: 0.28 },
    { scale: 1, turn: 0, at: 0.4 },
    { turn: 14, at: 0.8 },
    { scale: 0.3, turn: 60, opacity: 0 },
  ], { delay });
  flower(112, 0, -16, 420);
  range(4).forEach(index => {
    const { x, y } = around(-TURN / 4 + (index / 4) * TURN, 152);
    flower(50, x, y, 640 + index * 90);
  });
  range(16).forEach(index => {
    const start = (index / 16) * TURN;
    add(stage, index % 4 ? 'cast-leaf-green' : 'cast-leaf-gold', between(24, 40), range(5).map(step => ({
      ...around(start + step * 0.5, 60 + step * 36),
      turn: degrees(start) + step * 85,
      flip: step % 2 ? 0.5 : 1,
      opacity: step === 0 || step === 4 ? 0 : 1,
    })), { delay: 350 + index * 65, duration: 1050, easing: 'linear' });
  });
};

// Gears wind up, clank into place and let off steam.
const thaumaturgy: Effect = stage => {
  const CLANK = 640;
  const at = (ms: number) => ms / CAST_MS;
  const gear = (piece: Piece, width: number, x: number, y: number, turn: number, isBehind = false) => add(stage, piece, width, [
    { x: x * 2.6, y: y * 2.6, scale: 0.3, turn: -turn, opacity: 0 },
    { x: x * 1.35, y: y * 1.35, scale: 1.05, turn: 0, opacity: 1, at: at(CLANK - 160) },
    { x, y, scale: 1, turn: turn * 0.06, at: at(CLANK) },
    { turn: turn * 0.06, at: at(CLANK + 110) },
    { turn, at: 0.86 },
    { turn: turn * 1.15, scale: 1.2, opacity: 0 },
  ], { easing: 'linear', isBehind });
  gear('cast-gear-brass', 392, 0, 0, 100, true);
  // The two in front share a line of teeth, so the smaller one turns faster the other way.
  gear('cast-gear-copper', 132, -44, -26, 260);
  gear('cast-gear-steel', 104, 52, 10, -325);
  sparks(stage, ['gold', 'blue'], 14, CLANK, { x: 8, y: -10 });
  range(10).forEach(index => {
    const angle = (index / 10) * TURN;
    add(stage, 'cast-puff-white', between(58, 92), [
      { ...around(angle, 120), scale: 0.2, opacity: 0 },
      { ...around(angle, 168), scale: 0.9, opacity: 0.95, at: 0.25 },
      { x: around(angle, 225).x, y: around(angle, 200).y - 60, scale: 1.5, opacity: 0 },
    ], { delay: CLANK + 80 + (index % 4) * 150, duration: 950 });
  });
};

// A skull rises out of the mist, and ghosts slip away.
const necromancy: Effect = stage => {
  whirlpool(stage, 'green', 244, 330);
  add(stage, 'cast-skull-bone', 122, [
    { y: 80, scale: 0.4, opacity: 0 },
    { y: -22, scale: 1.08, opacity: 1, at: 0.34 },
    { scale: 1, turn: -5, at: 0.46 },
    { turn: 5, at: 0.58 },
    { turn: -3, at: 0.7 },
    { turn: 0, scale: 1.08, at: 0.8 },
    { y: -50, scale: 1.9, opacity: 0 },
  ], { delay: 120, easing: 'ease-in-out' });
  range(6).forEach(index => {
    const side = index % 2 ? 1 : -1;
    const x = side * between(70, 125);
    add(stage, 'cast-ghost-green', between(54, 78), [
      { x: x * 0.7, y: 120, scale: 0.3, flip: side, opacity: 0 },
      { x: x + 18, y: 40, scale: 0.9, turn: 8, opacity: 0.95, at: 0.3 },
      { x: x - 18, y: -50, scale: 1, turn: -8, at: 0.6 },
      { x: x * 1.4, y: -215, scale: 0.8, turn: 10, opacity: 0 },
    ], { delay: 380 + index * 130, duration: 1300, easing: 'ease-in-out' });
  });
  range(8).forEach(index => {
    const x = -140 + index * 40;
    add(stage, 'cast-puff-green', between(80, 120), [
      { x: x * 0.6, y: 125, scale: 0.4, opacity: 0 },
      { x, y: between(100, 130), scale: 1, opacity: 0.85, at: 0.3 },
      { x: x * 1.35, y: 95, scale: 1.35, opacity: 0 },
    ], { delay: (index % 4) * 130, duration: 1700 });
  });
};

// The Arch-Mage's spell calls on every school at once: one piece of each on the seven points of the star.
const wild: Effect = stage => {
  const pieces: [Piece, number][] = [
    ['tower-crystal-blue', 56], ['cast-flame-tall', 48], ['cast-coin-gold', 54], ['cast-butterfly-pink', 70],
    ['cast-leaf-green', 56], ['cast-gear-brass', 66], ['cast-skull-bone', 54],
  ];
  pieces.forEach(([piece, width], index) => {
    const start = (index / 7) * TURN - TURN / 4;
    const appears = 0.06 + index * 0.05;
    add(stage, piece, width, [
      { ...around(start, 190), scale: 0, opacity: 0 },
      { ...around(start, 190), at: appears },
      { ...around(start, 118), scale: 1.2, opacity: 1, at: appears + 0.1 },
      ...range(4).map(step => ({ ...around(start + (step + 1) * 0.3, 118), scale: 1, at: 0.5 + step * 0.07 })),
      { ...around(start + 2.4, 20), scale: 0.5, at: 0.84 },
      { x: 0, y: 0, scale: 0, opacity: 0 },
    ], { easing: 'linear' });
  });
  sparks(stage, ['gold', 'red', 'pink', 'green', 'blue'], 20, CAST_MS * 0.8 - 300);
};

const EFFECTS: Record<string, Effect> = {
  Conjuring: conjuring, Sorcery: sorcery, Alchemy: alchemy, Enchantment: enchantment, Druidry: druidry, Thaumaturgy: thaumaturgy, Necromancy: necromancy, Wild: wild,
};

export const hasEffect = (school: string) => school in EFFECTS;

export const playSchoolEffect = (school: string, stage: HTMLElement) => EFFECTS[school]?.(stage);

let loaded: HTMLImageElement[] | undefined;

// Fetched ahead of time, so that the first spell of a game isn't cast with missing pieces.
export const loadSchoolEffects = () => {
  loaded ??= PIECES.map(piece => picture(piece, 1));
};
