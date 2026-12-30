// The wizards and familiars that walk through the village on the join page.

export type Gait = 'walk' | 'hop' | 'leap' | 'fly' | 'stay';

export interface Villager {
  // Also the name of the picture in assets/walkers, made by art/walkers.py.
  id: string;
  name: string;
  gait: Gait;
  // The way the picture looks.
  faces: 'left' | 'right';
  // How tall next to a wizard.
  size: number;
  lines: string[];
}

const wizard = (name: string, faces: Villager['faces'], lines: string[]): Villager =>
  ({ id: name.toLowerCase().replace(' ', '-'), name, gait: 'walk', faces, size: 1, lines });

// Only those whose picture goes down to their feet or the hem of a long robe.
export const WIZARDS: Villager[] = [
  wizard('Elephant Enchanter', 'right', ['I remember you. You still owe me a peanut.', 'I never forget a face. Or a snack.', 'Do these robes make my ears look big?']),
  wizard('Kangaroo Kinetist', 'left', ['Walking is just slow bouncing.', 'I lost my wand. Oh. It was in my pocket.', 'Race you to the tower!']),
  wizard('Lion Luminator', 'right', ['I glow. It is a gift.', 'Does this light flatter my mane?', 'You may take a picture.']),
  wizard('Monkey Mesmerist', 'right', ['You are getting sleepy. No? Pity.', 'Look into my swirl.', 'A banana is just a wand you can eat.']),
  wizard('Narwhal Necromancer', 'right', ['The skeletons and I had a lovely tea.', 'My hat keeps sliding down my horn.', 'Have you seen a femur? Asking for a friend.']),
  wizard('Owl Oracle', 'right', ['I foresaw you clicking on me.', 'I foresee soup.', 'Whoooo goes there?']),
  wizard('Penguin Pyrotechnician', 'right', ['It was a small explosion.', 'Fire is just spicy snow.', 'Does anyone smell fuse?']),
  wizard('Sloth Sorcerer', 'right', ['I left home on Tuesday.', 'Almost... there...', 'What\'s the hurry?']),
  wizard('Walrus Warlock', 'left', ['My mustache is the source of my power.', 'In my day we walked uphill both ways.', 'Call this cold?']),
];

export const FAMILIARS: Villager[] = [
  { id: 'fox', name: 'Summoner Fox', gait: 'hop', faces: 'right', size: 0.62, lines: ['Yip!', 'Yip yip!', 'Hrrr?'] },
  { id: 'wolf', name: 'Spirit Wolf', gait: 'hop', faces: 'right', size: 0.72, lines: ['Awoo!', 'Woof.', 'Snff snff.'] },
  { id: 'deer', name: 'Magical Deer', gait: 'leap', faces: 'right', size: 0.78, lines: ['Fweee!', 'Snort.', 'Flutter flutter.'] },
  { id: 'owl', name: 'Enchanted Owl', gait: 'fly', faces: 'right', size: 0.62, lines: ['Hoo?', 'Hoo hoo.', 'Hooooo.'] },
  { id: 'phoenix', name: 'Miracle Phoenix', gait: 'fly', faces: 'right', size: 0.8, lines: ['Kreee!', 'Fwoosh.', 'Chirp?'] },
];

// These have found a good spot.
export const VILLAGE_CAT = 'cat';
export const RESIDENTS: (Villager & { at: [number, number] })[] = [
  { id: VILLAGE_CAT, name: 'Hearth Cat', gait: 'stay', faces: 'right', size: 0.95, at: [592, 618], lines: ['Mrrp?', 'Prrrrr.', 'Mrow.'] },
  { id: 'raven', name: 'Undead Raven', gait: 'stay', faces: 'right', size: 0.7, at: [1046, 716], lines: ['Caw.', 'Nevermore. Or maybe later.', 'The skull is my roommate.'] },
  { id: 'serpent', name: 'Transmuted Serpent', gait: 'stay', faces: 'right', size: 0.85, at: [1262, 812], lines: ['Ssssoup?', 'Ssstir it for me.', 'Sssalutations.'] },
];

// Where they can stand, in the pixels of the village picture, and where each spot leads. Everything is on the path
// or the open ground around it. Nobody stands at a doorstep: that is where they come from and go to.
interface Spot { at: [number, number]; to: string[]; isDoorstep?: true }
export const SPOTS: Record<string, Spot> = {
  hills: { at: [862, 428], to: ['bend'], isDoorstep: true },
  treehouse: { at: [640, 540], to: ['stairs'], isDoorstep: true },
  bend: { at: [1022, 470], to: ['hills', 'curve'] },
  curve: { at: [1030, 535], to: ['bend', 'fork'] },
  fork: { at: [885, 600], to: ['curve', 'stairs', 'narrows'] },
  stairs: { at: [750, 575], to: ['treehouse', 'fork'] },
  narrows: { at: [935, 690], to: ['fork', 'middle', 'stump'] },
  stump: { at: [850, 770], to: ['narrows', 'middle', 'left'] },
  middle: { at: [900, 850], to: ['narrows', 'stump', 'front', 'stone'] },
  left: { at: [690, 830], to: ['stump', 'front'] },
  front: { at: [745, 895], to: ['left', 'middle'] },
  stone: { at: [1100, 865], to: ['middle'] },
};
export const DOORSTEPS = Object.keys(SPOTS).filter(id => SPOTS[id].isDoorstep);

// How tall a wizard is with their feet at this height in the picture.
export const heightAt = (y: number) => Math.max(38, (y - 330) * 0.36);

export const WALKER_COUNT = 3;
export const isWizard = (villager: Villager) => WIZARDS.includes(villager);

// Whoever comes to the village next, now that these are in it. There is always a wizard among them.
export const nextVisitor = (present: Villager[], random = Math.random): Villager => {
  const others = [...WIZARDS, ...FAMILIARS].filter(villager => !present.includes(villager) && (present.some(isWizard) || isWizard(villager)));
  return others[Math.floor(random() * others.length)];
};

// Where to go from here. Never to a spot that somebody else has, and not straight back unless there is nothing else.
export const nextSpot = (from: string, before: string | null, taken: string[], canLeave = true, random = Math.random): string | null => {
  const free = SPOTS[from].to.filter(id => (SPOTS[id].isDoorstep ? canLeave : !taken.includes(id)));
  const onward = free.filter(id => id !== before);
  const choices = onward.length > 0 ? onward : free;
  return choices[Math.floor(random() * choices.length)] ?? null;
};
