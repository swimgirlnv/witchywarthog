import { companionOf, COMPANIONS, type CompanionId } from './familiars';
import { gameRenownOf } from './rewards';
import type { PlayerStats } from './stats';

// Familiars grow with every finished game that they were along for. It is only for show, and never changes a game.
// Everything a level brings is worked out here, and only the experience is saved.

export const TRICK_MOVES = [
  'bow', 'leap', 'spin', 'flip', 'juggle', 'sing', 'hover', 'sway', 'vanish', 'summon', 'transmute', 'bloom', 'moon', 'rebirth',
] as const;
export type TrickMove = (typeof TRICK_MOVES)[number];

export interface Trick {
  move: TrickMove;
  name: string;
  // Pictures from art/painted that fly along.
  props?: string[];
}

// In the order they are learned. The last one shows off the familiar's own magic.
export const TRICKS: Record<CompanionId, readonly Trick[]> = {
  cat: [
    { move: 'bow', name: 'Big Stretch' },
    { move: 'leap', name: 'Pounce' },
    { move: 'juggle', name: 'Star Toss', props: ['cast-spark-gold'] },
    { move: 'flip', name: 'Nine Lives Flip' },
    { move: 'vanish', name: 'Shadow Step', props: ['cast-puff-white', 'cast-spark-green'] },
  ],
  fox: [
    { move: 'bow', name: 'Play Bow' },
    { move: 'spin', name: 'Tail Chase' },
    { move: 'leap', name: 'Snow Dive' },
    { move: 'juggle', name: 'Foxfire', props: ['cast-flame-tall'] },
    { move: 'summon', name: 'Summoning Circle', props: ['cast-swirl-blue', 'cast-spark-blue'] },
  ],
  owl: [
    { move: 'sing', name: 'Midnight Hoot', props: ['icon-music'] },
    { move: 'hover', name: 'Silent Flight' },
    { move: 'spin', name: 'Whirlwind' },
    { move: 'juggle', name: 'Gear Juggle', props: ['cast-gear-brass', 'cast-gear-steel', 'cast-gear-copper'] },
    { move: 'summon', name: 'Star Enchantment', props: ['cast-spark-blue', 'cast-spark-gold'] },
  ],
  serpent: [
    { move: 'sway', name: 'Charmed Sway', props: ['icon-music'] },
    { move: 'bow', name: 'Slither Bow' },
    { move: 'juggle', name: 'Potion Juggle', props: ['cast-flask-green', 'cast-bubble-green'] },
    { move: 'spin', name: 'Coil Spin' },
    { move: 'transmute', name: 'Changing Scales', props: ['cast-swirl-green', 'cast-swirl-pink', 'cast-swirl-blue'] },
  ],
  deer: [
    { move: 'bow', name: 'Curtsy' },
    { move: 'leap', name: 'Moonlit Leap' },
    { move: 'hover', name: 'Butterfly Glide' },
    { move: 'juggle', name: 'Blossom Toss', props: ['cast-blossom-pink'] },
    { move: 'bloom', name: 'Full Bloom', props: ['cast-blossom-pink', 'cast-butterfly-pink'] },
  ],
  wolf: [
    { move: 'bow', name: 'Low Bow' },
    { move: 'spin', name: 'Leaf Chase' },
    { move: 'juggle', name: 'Autumn Toss', props: ['cast-leaf-gold', 'cast-leaf-green'] },
    { move: 'leap', name: 'Great Bound' },
    { move: 'moon', name: 'Call the Moon', props: ['cast-ghost-green', 'cast-spark-green'] },
  ],
  phoenix: [
    { move: 'hover', name: 'Rising Heat' },
    { move: 'spin', name: 'Fire Twirl' },
    { move: 'flip', name: 'Loop the Loop' },
    { move: 'juggle', name: 'Ember Juggle', props: ['cast-fire-ball'] },
    { move: 'rebirth', name: 'Rise from Ashes', props: ['cast-flame-tall', 'cast-spark-red'] },
  ],
  raven: [
    { move: 'sing', name: 'Grim Croak', props: ['icon-music'] },
    { move: 'bow', name: 'Grave Bow' },
    { move: 'juggle', name: 'Bone Juggle', props: ['cast-skull-bone'] },
    { move: 'leap', name: 'Haunted Hop' },
    { move: 'vanish', name: 'Fade to Black', props: ['cast-puff-green', 'cast-ghost-green'] },
  ],
};

// The coat that a familiar gets at the last level, painted by art/legends.py.
export const LEGENDS: Record<CompanionId, string> = {
  cat: 'Moonlight Cat',
  fox: 'Aurora Fox',
  owl: 'Sunfire Owl',
  serpent: 'Ember Serpent',
  deer: 'Frost Deer',
  wolf: 'Twilight Wolf',
  phoenix: 'Moonfire Phoenix',
  raven: 'Dusk Raven',
};

// Experience needed for each level, starting at level 1. A solo game brings 10 and an online game 20, more for a win.
const LEVELS = [0, 10, 40, 80, 140, 220, 320, 450, 620, 850];
export const MAX_LEVEL = LEVELS.length;
export const TRICK_LEVELS = [2, 4, 5, 7, 9];
// From here on it sits on gold.
export const GOLD_CUSHION_LEVEL = 8;

export interface Stage {
  name: string;
  level: number;
  // Compared with the grown familiar. The young have a big head and eyes, and small wings and tails.
  size: number;
  head: number;
  eyes: number;
  limbs: number;
  hasHalo?: boolean;
}

const GROWN = { size: 1, head: 1, eyes: 1, limbs: 1 };

const STAGES: Stage[] = [
  { name: 'Little', level: 1, size: 0.66, head: 1.6, eyes: 1.4, limbs: 0.8 },
  { name: 'Young', level: 3, size: 0.84, head: 1.22, eyes: 1.18, limbs: 0.9 },
  { name: 'Grown', level: 6, ...GROWN },
  { name: 'Legendary', level: MAX_LEVEL, ...GROWN, hasHalo: true },
];

export const stageAt = (level: number): Stage => [...STAGES].reverse().find(stage => stage.level <= level) ?? STAGES[0];

export const tricksAt = (id: CompanionId, level: number) => TRICKS[id].filter((_, index) => TRICK_LEVELS[index] <= level);

// Games finished without a familiar.
const NOBODY = 'none';

// Nobody wrote down who was along for the games before familiars could grow. All of them go to one familiar:
// the most experienced, or else the picked one. The next finished game saves that, see growFamiliar.
const unclaimedXp = (stats: PlayerStats) =>
  Math.max(0, gameRenownOf(stats) - Object.values(stats.familiarXp ?? {}).reduce((sum, xp) => sum + xp, 0));
const heirOf = ({ familiarXp = {} }: PlayerStats, picked: string | undefined): CompanionId | undefined => {
  const [first] = COMPANIONS.map(({ id }) => id).filter(id => familiarXp[id]).sort((a, b) => familiarXp[b] - familiarXp[a]);
  return first ?? companionOf(picked)?.id;
};

// Each familiar only learns from the games that it was along for itself. The picked one is the player's current familiar.
export const experienceOf = (stats: PlayerStats, id: CompanionId, picked?: string) =>
  (stats.familiarXp?.[id] ?? 0) + (heirOf(stats, picked) === id ? unclaimedXp(stats) : 0);

export const growthOf = (stats: PlayerStats, id: CompanionId, picked?: string) => {
  const experience = experienceOf(stats, id, picked);
  const level = LEVELS.filter(needed => needed <= experience).length;
  const next = LEVELS[level];
  return {
    level,
    stage: stageAt(level),
    // How far it is from this level to the next, from 0 to 1.
    progress: next === undefined ? 1 : (experience - LEVELS[level - 1]) / (next - LEVELS[level - 1]),
  };
};

// Credits a finished game to the familiar that was along.
export const growFamiliar = (before: PlayerStats, after: PlayerStats, id: CompanionId | undefined): PlayerStats => {
  const key = id ?? NOBODY;
  const earned = gameRenownOf(after) - gameRenownOf(before);
  const heir = heirOf(before, id);
  const known = { ...before.familiarXp };
  if (heir) known[heir] = (known[heir] ?? 0) + unclaimedXp(before);
  return { ...after, familiarXp: { ...known, [key]: (known[key] ?? 0) + earned } };
};

// What is new since an earlier level, in words.
export const gainedBetween = (id: CompanionId, from: number, to: number): string[] => [
  ...STAGES.filter(({ level }) => level > from && level <= to).map(({ name }) => name),
  ...TRICKS[id].filter((_, index) => TRICK_LEVELS[index] > from && TRICK_LEVELS[index] <= to).map(({ name }) => name),
  ...(GOLD_CUSHION_LEVEL > from && GOLD_CUSHION_LEVEL <= to ? ['Golden cushion'] : []),
  ...(from < MAX_LEVEL && to >= MAX_LEVEL ? [`${LEGENDS[id]} coat`] : []),
];
