import type { CompanionId } from '../../profile/familiars';

// How the drawings of the familiars in art/painted move, in the units of those drawings.
interface Eye {
  at: readonly [x: number, y: number];
  // Half the width and half the height.
  size: readonly [x: number, y: number];
  tilt?: number;
  // The outer corner is on the right instead of the left.
  isMirrored?: boolean;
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
    // Eyes of light with a dark line around them, as on the cards, or a cat's with an upright pupil.
    look: 'glow' | 'round' | 'slit';
  };
}

const wings = (left: string, right: string, swing: number) => [
  { part: 'wing-right', around: right, swing: `${-swing}deg` },
  { part: 'wing-left', around: left, swing: `${swing}deg` },
];

export const POSES: Record<CompanionId, Pose> = {
  cat: {
    neck: '78px 36px', limbs: [{ part: 'tail', around: '34px 112px', swing: '-1.5deg', isInFront: true }],
    eyes: { places: [{ at: [78.6, 19.6], size: [3.8, 3] }, { at: [89.6, 19.3], size: [1.8, 2.8], isMirrored: true }], iris: '#a8f030', lid: '#1a1030', look: 'slit' },
  },
  fox: {
    neck: '58px 40px', limbs: [{ part: 'tail', around: '98px 78px', swing: '-1.6deg', isInFront: true }],
    eyes: { places: [{ at: [55, 24.3], size: [3.1, 2.6], tilt: 6 }], iris: '#38dcff', lid: '#1a1030', look: 'glow' },
  },
  owl: {
    neck: '64px 74px', limbs: wings('46px 86px', '82px 86px', 5),
    eyes: { places: [{ at: [55, 63.2], size: [3.4, 2.4], tilt: 14 }, { at: [73, 63.2], size: [3.4, 2.4], tilt: -14, isMirrored: true }], iris: '#30d0ff', lid: '#1c1848', look: 'glow' },
  },
  serpent: {
    neck: '64px 56px', limbs: [{ part: 'tail', around: '104px 82px', swing: '3deg' }],
    eyes: { places: [{ at: [53.6, 38.2], size: [2.9, 2.6], tilt: 24 }, { at: [74.4, 38.2], size: [2.9, 2.6], tilt: -24, isMirrored: true }], iris: '#ff4a34', lid: '#7cdc3c', look: 'glow' },
  },
  deer: {
    neck: '94px 50px', limbs: [{ part: 'wing-right', around: '80px 63px', swing: '-6deg' }, { part: 'wing-left', around: '80px 61px', swing: '5deg' }],
    eyes: { places: [{ at: [98.4, 43], size: [2.4, 1.8], tilt: 8 }], iris: '#ff8ce8', lid: '#3a1040', look: 'glow' },
  },
  wolf: {
    neck: '58px 42px', limbs: [{ part: 'tail', around: '98px 78px', swing: '-1.6deg', isInFront: true }],
    eyes: { places: [{ at: [63, 25.4], size: [2.8, 2.4], tilt: 8 }], iris: '#22f0b0', lid: '#241208', look: 'glow' },
  },
  phoenix: {
    neck: '61px 56px', limbs: [{ part: 'tail', around: '50px 78px', swing: '3deg' }, ...wings('53px 60px', '72px 60px', 6)],
    eyes: { places: [{ at: [61.4, 41.9], size: [1.5, 1.1], tilt: 12 }], iris: '#7cf0ff', lid: '#5c1808', look: 'glow' },
  },
  raven: {
    neck: '82px 20px', limbs: [{ part: 'tail', around: '56px 60px', swing: '2deg' }],
    eyes: { places: [{ at: [81.6, 3.8], size: [2.9, 2.9] }], iris: '#d040ff', lid: '#c8b8f0', look: 'round' },
  },
};
