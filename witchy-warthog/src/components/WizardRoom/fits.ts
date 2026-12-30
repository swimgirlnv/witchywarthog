import type { CompanionId } from '../../profile/familiars';

// Where clothes sit on each familiar, in the units of the drawings in art/painted.
type Point = readonly [x: number, y: number];

interface Place {
  // The middle of the brim, or of the front of the neck.
  at: Point;
  width: number;
  tilt?: number;
  // Over the head, whose feathers or fur would hide it.
  isInFront?: boolean;
}

export interface SpecsFit {
  // The one in front comes first, and a monocle has only that one.
  lenses: { at: Point; radius: number; squeeze?: number }[];
  // From the lenses to the ears, and over the nose.
  arms: string;
  bridge: string;
}

export interface Fit {
  hat: Place;
  neck: Place;
  specs: SpecsFit;
}

export const FITS: Record<CompanionId, Fit> = {
  cat: {
    hat: { at: [81, 9], width: 25, tilt: 5 }, neck: { at: [77.5, 38.5], width: 27, tilt: 2 },
    specs: { lenses: [{ at: [78.6, 19.6], radius: 5.6 }, { at: [89.8, 19.3], radius: 5.2, squeeze: 0.6 }], arms: 'M73 19Q69 17.5 65 18', bridge: 'M84.1 18.8Q85.4 17.4 86.8 18.6' },
  },
  fox: {
    hat: { at: [57, 9], width: 27, tilt: 4 }, neck: { at: [56, 45], width: 38, tilt: 3 },
    specs: { lenses: [{ at: [55, 24.3], radius: 6.6 }], arms: 'M48.4 23.6Q43 20.5 38 21', bridge: 'M61.4 22.6Q65 19.6 69 21.4' },
  },
  owl: {
    hat: { at: [64, 46], width: 34 }, neck: { at: [64, 78], width: 36 },
    specs: { lenses: [{ at: [55, 63], radius: 7.4 }, { at: [73, 63], radius: 7.4 }], arms: 'M47.6 62L44 60.4M80.4 62L84 60.4', bridge: 'M62.2 61.6Q64 59.6 65.8 61.6' },
  },
  serpent: {
    hat: { at: [64, 22], width: 32 }, neck: { at: [59, 59], width: 24, tilt: 6 },
    specs: { lenses: [{ at: [53.6, 38], radius: 7 }, { at: [74.4, 38], radius: 7 }], arms: 'M46.7 37L43 34.4M81.3 37L85 34.4', bridge: 'M60.4 36.8Q64 33.4 67.6 36.8' },
  },
  deer: {
    hat: { at: [95, 37.2], width: 18, tilt: 6 }, neck: { at: [93, 54], width: 17, tilt: 2 },
    specs: { lenses: [{ at: [98.4, 43], radius: 4.2 }], arms: 'M94.2 42.4Q91 40.6 88 41', bridge: 'M102.4 42Q104 40.6 105.6 41.6' },
  },
  wolf: {
    hat: { at: [57, 11], width: 26, tilt: 6 }, neck: { at: [58, 45], width: 34, tilt: 3, isInFront: true },
    specs: { lenses: [{ at: [63, 25.4], radius: 6.2 }], arms: 'M56.9 24.4Q51 20.5 45 20.6', bridge: 'M69 23.6Q71 21.6 73 23' },
  },
  phoenix: {
    hat: { at: [61.5, 37.4], width: 15, tilt: 14 }, neck: { at: [62, 53], width: 15, tilt: 4, isInFront: true },
    specs: { lenses: [{ at: [61.4, 41.9], radius: 3.1 }], arms: 'M58.4 41.4Q56 39.8 53.5 40', bridge: 'M64.4 41.2Q65.6 40.4 66.8 41.2' },
  },
  raven: {
    hat: { at: [82, -5.5], width: 27, tilt: -5 }, neck: { at: [83, 25], width: 32, tilt: 2 },
    specs: { lenses: [{ at: [81.6, 3.8], radius: 6.6 }], arms: 'M75 4Q71.5 4.6 68.6 8', bridge: 'M88 1.8Q90 -.6 92.6 0' },
  },
};

// A pair of spectacles on its own, in the wardrobe.
export const FLAT_SPECS: SpecsFit = { lenses: [{ at: [18, 34], radius: 12 }, { at: [46, 34], radius: 12 }], arms: '', bridge: 'M29.6 32Q32 28.6 34.4 32' };
