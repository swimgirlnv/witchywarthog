import type { CompanionId } from '../../profile/familiars';

// How the familiars that are cut from their cards move. A card stays in one piece: it is laid over a fine net, and the
// net bends. Places are parts of the picture, from 0,0 in the upper left to 1,1 in the lower right. Angles are in radians.

type Point = readonly [x: number, y: number];

// A tail, wing or leg that swings from its root to its tip, with the tip a little behind.
interface Limb {
  root: Point;
  tip: Point;
  // How far to each side of that line the limb reaches.
  reach: number;
  swing: number;
  // Swings for each second.
  pace: number;
  lag: number;
  // Keeps the rest of the body still: nothing moves at the first x, and everything does from the second on.
  between?: readonly [still: number, free: number];
}

interface Eye {
  at: Point;
  size: Point;
  tilt: number;
  lid: string;
}

export interface Living {
  limbs: Limb[];
  head: { at: Point; inner: number; outer: number; neck: Point; nod: number; isFacingUs?: boolean };
  eyes: Eye[];
  // Nothing under this line breathes.
  ground: number;
  // For the ones that hang in the air.
  isFloating?: boolean;
}

const wings = (root: Point, tip: Point, between: readonly [number, number], swing: number, pace: number): Limb[] => [
  { root, tip, between, reach: 0.5, swing, pace, lag: 0.9 },
  { root: [1 - root[0], root[1]], tip: [1 - tip[0], tip[1]], between: [1 - between[0], 1 - between[1]], reach: 0.5, swing: -swing, pace, lag: 0.9 },
];

const sittingTail: Limb = { root: [0.7, 0.86], tip: [0.3, 0.9], reach: 0.25, swing: 0.1, pace: 0.24, lag: 1.3 };

export const LIVING: Partial<Record<CompanionId, Living>> = {
  fox: {
    limbs: [sittingTail],
    head: { at: [0.39, 0.22], inner: 0.2, outer: 0.38, neck: [0.4, 0.4], nod: 0.15 },
    eyes: [{ at: [0.436, 0.268], size: [0.034, 0.022], tilt: 0.5, lid: '#8f68dc' }],
    ground: 0.95,
  },
  wolf: {
    limbs: [sittingTail],
    head: { at: [0.42, 0.25], inner: 0.24, outer: 0.44, neck: [0.42, 0.46], nod: 0.14 },
    eyes: [{ at: [0.488, 0.255], size: [0.027, 0.025], tilt: 0.2, lid: '#a06a34' }],
    ground: 0.95,
  },
  owl: {
    limbs: wings([0.37, 0.72], [0.08, 0.38], [0.36, 0.22], 0.11, 0.3),
    head: { at: [0.5, 0.5], inner: 0.12, outer: 0.24, neck: [0.5, 0.66], nod: 0, isFacingUs: true },
    eyes: [
      { at: [0.437, 0.541], size: [0.032, 0.023], tilt: 0.5, lid: '#cfc6e4' },
      { at: [0.565, 0.541], size: [0.032, 0.023], tilt: -0.5, lid: '#cfc6e4' },
    ],
    ground: 0.9,
  },
  serpent: {
    limbs: [],
    head: { at: [0.5, 0.2], inner: 0.15, outer: 0.36, neck: [0.5, 0.42], nod: 0, isFacingUs: true },
    eyes: [
      { at: [0.445, 0.273], size: [0.021, 0.028], tilt: -0.35, lid: '#4c9238' },
      { at: [0.555, 0.273], size: [0.021, 0.028], tilt: 0.35, lid: '#4c9238' },
    ],
    ground: 0.7,
  },
  deer: {
    limbs: [
      { root: [0.62, 0.54], tip: [0.13, 0.08], between: [0.62, 0.5], reach: 0.42, swing: 0.12, pace: 0.42, lag: 0.8 },
      { root: [0.75, 0.62], tip: [0.83, 0.7], reach: 0.14, swing: 0.1, pace: 0.21, lag: 0.6 },
      { root: [0.42, 0.7], tip: [0.22, 0.9], reach: 0.14, swing: 0.07, pace: 0.21, lag: 0.8 },
    ],
    head: { at: [0.72, 0.27], inner: 0.15, outer: 0.29, neck: [0.7, 0.48], nod: 0.1 },
    // It has its eyes closed on the card.
    eyes: [],
    ground: 1,
    isFloating: true,
  },
  phoenix: {
    limbs: [
      ...wings([0.46, 0.56], [0.05, 0.25], [0.43, 0.28], 0.15, 0.38),
      { root: [0.42, 0.6], tip: [0.42, 0.93], reach: 0.24, swing: 0.13, pace: 0.24, lag: 1.6 },
    ],
    head: { at: [0.46, 0.38], inner: 0.08, outer: 0.17, neck: [0.49, 0.5], nod: 0.14 },
    eyes: [],
    ground: 1,
    isFloating: true,
  },
  raven: {
    limbs: [{ root: [0.42, 0.55], tip: [0.2, 0.95], between: [0.46, 0.36], reach: 0.2, swing: 0.045, pace: 0.2, lag: 0.9 }],
    head: { at: [0.67, 0.1], inner: 0.15, outer: 0.29, neck: [0.62, 0.24], nod: 0.15 },
    eyes: [{ at: [0.628, 0.096], size: [0.032, 0.032], tilt: 0, lid: '#4d4478' }],
    ground: 0.62,
  },
};

// What the familiar is doing. Looks go from -1 to 1, and the others from 0 to 1.
export interface Mood {
  lookX: number;
  lookY: number;
  sleep: number;
  joy: number;
  // Seconds, which run faster for the limbs when it is happy.
  breath: number;
  limb: number;
}

const TURN = Math.PI * 2;
const ease = (low: number, high: number, value: number) => {
  const part = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return part * part * (3 - 2 * part);
};

// Rows and columns of the net.
export const NET = 40;

export const restingNet = () => {
  const net = new Float32Array((NET + 1) ** 2 * 2);
  for (let row = 0, index = 0; row <= NET; row++) {
    for (let column = 0; column <= NET; column++) {
      net[index++] = column / NET;
      net[index++] = row / NET;
    }
  }
  return net;
};

// How much of each limb and of the head is in each knot of the net. This never changes, so it is worked out once.
export const weigh = ({ limbs, head }: Living, net: Float32Array) => {
  const measure = (weight: (x: number, y: number) => number) =>
    Float32Array.from({ length: net.length / 2 }, (_, knot) => weight(net[knot * 2], net[knot * 2 + 1]));
  return {
    head: measure((x, y) => 1 - ease(head.inner, head.outer, Math.hypot(x - head.at[0], y - head.at[1]))),
    limbs: limbs.map(({ root, tip, reach, between }) => {
      const [wayX, wayY] = [tip[0] - root[0], tip[1] - root[1]];
      const length = Math.hypot(wayX, wayY);
      return measure((x, y) => {
        const along = ((x - root[0]) * wayX + (y - root[1]) * wayY) / length ** 2;
        const aside = Math.abs((x - root[0]) * wayY - (y - root[1]) * wayX) / length;
        return ease(0, 1, along) * (1 - ease(reach * 0.55, reach, aside)) * (between ? ease(0, 1, (x - between[0]) / (between[1] - between[0])) : 1);
      });
    }),
  };
};

// Moves every knot of the net to where it is in this mood.
export const bend = (living: Living, rest: Float32Array, weights: ReturnType<typeof weigh>, mood: Mood, bent: Float32Array) => {
  const { limbs, head, ground, isFloating } = living;
  const inhale = Math.sin((mood.breath * TURN) / 4.2);
  const drift = isFloating ? Math.sin((mood.breath * TURN) / 5.2) * 0.014 : 0;
  const calm = 1 - 0.65 * mood.sleep;

  // The head follows the breath a little late.
  const late = Math.sin((mood.breath * TURN) / 4.2 - 0.7);
  const turn = head.isFacingUs
    ? mood.lookX * 0.08 * (1 - mood.sleep) + mood.sleep * 0.07 + mood.joy * Math.sin(mood.limb * 9) * 0.05
    : (mood.lookY * 0.07 + mood.lookX * 0.025) * (1 - mood.sleep) + mood.sleep * head.nod - mood.joy * 0.07 + late * 0.012;
  const headX = mood.lookX * 0.014 * (1 - mood.sleep);
  const headY = mood.lookY * 0.01 * (1 - mood.sleep) + mood.sleep * 0.022 - late * 0.003;

  for (let knot = 0; knot < rest.length / 2; knot++) {
    const x = rest[knot * 2];
    const y = rest[knot * 2 + 1];
    let moveX = 0;
    let moveY = drift;

    const above = Math.max(0, ground - y);
    moveY -= above * 0.017 * inhale;
    moveX += (x - 0.5) * 0.016 * inhale * ease(0, 0.25, above);

    limbs.forEach(({ root, swing, pace, lag }, index) => {
      const weight = weights.limbs[index][knot];
      if (weight === 0) return;
      const angle = swing * calm * (1 + 0.3 * mood.joy) * weight * Math.sin(mood.limb * TURN * pace - lag * weight);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      moveX += (x - root[0]) * (cos - 1) - (y - root[1]) * sin;
      moveY += (x - root[0]) * sin + (y - root[1]) * (cos - 1);
    });

    const weight = weights.head[knot];
    if (weight > 0) {
      const [cos, sin] = [Math.cos(turn * weight), Math.sin(turn * weight)];
      moveX += (x - head.neck[0]) * (cos - 1) - (y - head.neck[1]) * sin + headX * weight;
      moveY += (x - head.neck[0]) * sin + (y - head.neck[1]) * (cos - 1) + headY * weight;
    }
    bent[knot * 2] = x + moveX;
    bent[knot * 2 + 1] = y + moveY;
  }
};
