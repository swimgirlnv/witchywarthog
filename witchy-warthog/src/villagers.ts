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

export const WIZARDS: Villager[] = [
  wizard('Dragon Druid', 'left', ['I only sneezed on one roof today.', 'The trees say hello.', 'Mind the ferns, please.']),
  wizard('Elephant Enchanter', 'right', ['I remember you. You still owe me a peanut.', 'I never forget a face. Or a snack.', 'Do these robes make my ears look big?']),
  wizard('Kangaroo Kinetist', 'left', ['Walking is just slow bouncing.', 'I lost my wand. Oh. It was in my pocket.', 'Race you to the tower!']),
  wizard('Monkey Mesmerist', 'right', ['You are getting sleepy. No? Pity.', 'Look into my swirl.', 'A banana is just a wand you can eat.']),
  wizard('Narwhal Necromancer', 'right', ['The skeletons and I had a lovely tea.', 'My hat keeps sliding down my horn.', 'Have you seen a femur? Asking for a friend.']),
  wizard('Owl Oracle', 'right', ['I foresaw you clicking on me.', 'I foresee soup.', 'Whoooo goes there?']),
  wizard('Penguin Pyrotechnician', 'right', ['It was a small explosion.', 'Fire is just spicy snow.', 'Does anyone smell fuse?']),
  wizard('Quokka Quantumist', 'right', ['I am both here and at lunch.', 'Everything is lovely! Also not!', 'I left the cat in a box. Or did I?']),
  wizard('Raccoon Runemaster', 'right', ['That was in the bin when I found it.', 'I washed the runes. Now they are blank.', 'One wizard\'s trash is my entire library.']),
  wizard('Sloth Sorcerer', 'right', ['I left home on Tuesday.', 'Almost... there...', 'What\'s the hurry?']),
  wizard('Tiger Telekinetic', 'right', ['I am not walking. I am moving the village.', 'Stand still while I lift you.', 'My stripes are perfectly straight today.']),
  wizard('Unicorn Usurper', 'right', ['You may bow now.', 'When I am in charge, more glitter.', 'I am not plotting. I am planning.']),
  wizard('Vulture Vexer', 'right', ['I\'m not circling. I\'m strolling.', 'Is anyone going to finish that?', 'You look a little peaky. Good.']),
  wizard('Walrus Warlock', 'left', ['My mustache is the source of my power.', 'In my day we walked uphill both ways.', 'Call this cold?']),
  wizard('Xerus Xenomancer', 'right', ['They answered. They want nuts too.', 'I buried a star map somewhere here.', 'The moon is following me again.']),
  wizard('Yak Yeller', 'right', ['GOOD MORNING! OR EVENING!', 'THIS IS MY INDOOR VOICE.', 'DID SOMEBODY SAY SOMETHING?']),
];

export const FAMILIARS: Villager[] = [
  { id: 'cat', name: 'Hearth Cat', gait: 'hop', faces: 'right', size: 0.6, lines: ['Mrrp?', 'Prrrrr.', 'Mrow.'] },
  { id: 'fox', name: 'Summoner Fox', gait: 'hop', faces: 'right', size: 0.62, lines: ['Yip!', 'Yip yip!', 'Hrrr?'] },
  { id: 'wolf', name: 'Spirit Wolf', gait: 'hop', faces: 'right', size: 0.72, lines: ['Awoo!', 'Woof.', 'Snff snff.'] },
  { id: 'deer', name: 'Magical Deer', gait: 'leap', faces: 'right', size: 0.78, lines: ['Fweee!', 'Snort.', 'Flutter flutter.'] },
  { id: 'owl', name: 'Enchanted Owl', gait: 'fly', faces: 'right', size: 0.62, lines: ['Hoo?', 'Hoo hoo.', 'Hooooo.'] },
  { id: 'phoenix', name: 'Miracle Phoenix', gait: 'fly', faces: 'right', size: 0.8, lines: ['Kreee!', 'Fwoosh.', 'Chirp?'] },
];

// These have found a good spot.
export const RESIDENTS: (Villager & { at: [number, number] })[] = [
  { id: 'raven', name: 'Undead Raven', gait: 'stay', faces: 'right', size: 0.7, at: [1046, 716], lines: ['Caw.', 'Nevermore. Or maybe later.', 'The skull is my roommate.'] },
  { id: 'serpent', name: 'Transmuted Serpent', gait: 'stay', faces: 'right', size: 0.85, at: [1262, 812], lines: ['Ssssoup?', 'Ssstir it for me.', 'Sssalutations.'] },
];

// Where they can stand, in the pixels of the village picture, and where each spot leads. Everything is on the path
// or the open ground around it. Nobody stands at a doorstep: that is where they come from and go to.
interface Spot { at: [number, number]; to: string[]; isDoorstep?: true }
export const SPOTS: Record<string, Spot> = {
  hills: { at: [862, 428], to: ['bend'], isDoorstep: true },
  treehouse: { at: [640, 540], to: ['stairs'], isDoorstep: true },
  gate: { at: [805, 1075], to: ['front', 'middle'], isDoorstep: true },
  bend: { at: [1022, 470], to: ['hills', 'curve'] },
  curve: { at: [1030, 535], to: ['bend', 'fork'] },
  fork: { at: [885, 600], to: ['curve', 'stairs', 'narrows'] },
  stairs: { at: [750, 575], to: ['treehouse', 'fork'] },
  narrows: { at: [935, 690], to: ['fork', 'middle', 'stump'] },
  stump: { at: [850, 770], to: ['narrows', 'middle', 'left'] },
  middle: { at: [900, 850], to: ['narrows', 'stump', 'front', 'stone', 'gate'] },
  left: { at: [690, 830], to: ['stump', 'front'] },
  front: { at: [745, 935], to: ['left', 'middle', 'gate'] },
  stone: { at: [1100, 865], to: ['middle'] },
};
export const DOORSTEPS = Object.keys(SPOTS).filter(id => SPOTS[id].isDoorstep);

// How tall a wizard is with their feet at this height in the picture.
export const heightAt = (y: number) => Math.max(38, (y - 330) * 0.36);

// Where to go from here. Never to a spot that somebody else has, and not straight back unless there is nothing else.
export const nextSpot = (from: string, before: string | null, taken: string[], random = Math.random): string | null => {
  const free = SPOTS[from].to.filter(id => SPOTS[id].isDoorstep || !taken.includes(id));
  const onward = free.filter(id => id !== before);
  const choices = onward.length > 0 ? onward : free;
  return choices[Math.floor(random() * choices.length)] ?? null;
};
