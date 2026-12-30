import type { CompanionId } from '../../profile/familiars';

// How the drawings of the familiars in art/painted move, in the units of those drawings.
interface Eye {
  at: readonly [x: number, y: number];
  // Half the width and half the height.
  size: readonly [x: number, y: number];
  tilt?: number;
}

export interface Pose {
  // What the head turns around.
  neck: string;
  // The tail or the wings, painted under the body unless they are in front.
  limbs: { part: string; around: string; swing: string; isInFront?: boolean }[];
  eyes: {
    places: Eye[];
    iris: string;
    // The line of a closed eye.
    lid: string;
    // Upright, like a cat's, or else round.
    isSlit?: boolean;
  };
}

const wings = (left: string, right: string, swing: number) => [
  { part: 'wing-right', around: right, swing: `${-swing}deg` },
  { part: 'wing-left', around: left, swing: `${swing}deg` },
];
const curledTail = { part: 'tail', around: '40px 116px', swing: '-2.5deg', isInFront: true };

export const POSES: Record<CompanionId, Pose> = {
  cat: {
    neck: '76px 44px', limbs: [curledTail],
    eyes: { places: [{ at: [77.4, 26.6], size: [4.7, 3.7], tilt: 4 }, { at: [88.4, 26.4], size: [2.5, 3.4], tilt: -4 }], iris: '#9af03a', lid: '#8d6fd0', isSlit: true },
  },
  fox: {
    neck: '76px 46px', limbs: [curledTail],
    eyes: { places: [{ at: [79.5, 27], size: [4.8, 3.8], tilt: 10 }, { at: [91.3, 26.4], size: [2, 3.1], tilt: 6 }], iris: '#4fd8ff', lid: '#38205c' },
  },
  owl: {
    neck: '64px 62px', limbs: wings('50px 78px', '78px 78px', 6),
    eyes: { places: [{ at: [52.5, 43.5], size: [7, 6.2], tilt: 14 }, { at: [75.5, 43.5], size: [7, 6.2], tilt: -14 }], iris: '#4fd0ff', lid: '#cfc8e6' },
  },
  serpent: {
    neck: '74px 50px', limbs: [{ part: 'tail', around: '100px 108px', swing: '6deg' }],
    eyes: { places: [{ at: [70.5, 30.5], size: [5, 4.2], tilt: 10 }, { at: [89, 30.5], size: [3.2, 3.9], tilt: -12 }], iris: '#ffc428', lid: '#12401c', isSlit: true },
  },
  deer: {
    neck: '76px 54px', limbs: wings('56px 78px', '84px 78px', 5),
    eyes: { places: [{ at: [80.5, 33], size: [4.8, 4.4], tilt: 8 }, { at: [92, 32.4], size: [1.9, 3.5], tilt: 6 }], iris: '#ff9be8', lid: '#5a1c5c' },
  },
  wolf: {
    neck: '76px 46px', limbs: [curledTail],
    eyes: { places: [{ at: [79.5, 27], size: [4.8, 3.6], tilt: 12 }, { at: [91.3, 26.4], size: [2, 2.9], tilt: 6 }], iris: '#3ff0a0', lid: '#2e1a10' },
  },
  phoenix: {
    neck: '66px 48px', limbs: [{ part: 'tail', around: '64px 88px', swing: '3deg' }, ...wings('50px 68px', '78px 68px', 6)],
    eyes: { places: [{ at: [71.5, 30], size: [4.8, 4.2], tilt: 8 }, { at: [82, 29], size: [1.8, 3.2], tilt: 4 }], iris: '#ffe04a', lid: '#5c1808' },
  },
  raven: {
    neck: '76px 44px', limbs: [{ part: 'tail', around: '46px 88px', swing: '3deg' }],
    eyes: { places: [{ at: [79, 25], size: [5, 4.5], tilt: 6 }], iris: '#c06bff', lid: '#8d7cc8' },
  },
};
