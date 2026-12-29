import type { Power } from '../contexts/GameStateContext';
import type { Reagent } from './reagents';
import { shuffleArray } from './shuffle';

// The seven schools of magic (rulebook page 5).
export const schools: Power[] = [
  { id: 'conjuring', name: 'Conjuring', description: 'Summoning and creation', image: 'https://i.imgur.com/a4RpdV0.png' },
  { id: 'sorcery', name: 'Sorcery', description: 'Divination, pyrotechnics and the understanding of magic itself', image: 'https://i.imgur.com/wIuKR49.png' },
  { id: 'alchemy', name: 'Alchemy', description: 'Changing matter (especially into gold) and potions', image: 'https://i.imgur.com/oKHPi2G.png' },
  { id: 'enchantment', name: 'Enchantment', description: 'Charms, dazzles, sleep spells and other mind control', image: 'https://i.imgur.com/0TCztl1.png' },
  { id: 'druidry', name: 'Druidry', description: 'The magics of nature', image: 'https://i.imgur.com/L1kniUc.png' },
  { id: 'thaumaturgy', name: 'Thaumaturgy', description: 'Machines, traps, engines and mechanical devices', image: 'https://i.imgur.com/eotB4wd.png' },
  { id: 'necromancy', name: 'Necromancy', description: 'The dark magics of death and the undead', image: 'https://i.imgur.com/n4UFpM6.png' },
];

// One school per card, spread evenly so that every deck of seven or more cards has all seven.
export const dealSchools = (cardCount: number): Power[] => {
  const order = shuffleArray(schools);
  return shuffleArray(Array.from({ length: cardCount }, (_, index) => order[index % order.length]));
};

export const schoolNamed = (name: string): Power => schools.find(school => school.name === name)!;

// Only the Arch-Mage spell has this. It counts as any school when scoring.
export const WILD: Power = { id: 'wild', name: 'Wild', description: 'Counts as any school when scoring', image: '/wild-school.svg' };

// The reagent that goes with each school, as printed on the wizard, tower and familiar cards.
export const SCHOOL_REAGENTS: Record<string, Reagent> = {
  Conjuring: 'horn',
  Sorcery: 'foxglove',
  Alchemy: 'eyeOfNewt',
  Enchantment: 'mandrake',
  Druidry: 'toadstool',
  Thaumaturgy: 'sulphur',
  Necromancy: 'nightshade',
};
