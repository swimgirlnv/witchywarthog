import { Familiar } from "../contexts/GameStateContext";
import { noReagents } from './reagents';
import { SCHOOL_REAGENTS, schools } from './schools';

const powerImages: { [key: string]: string } = {
  'Conjuring': 'https://i.imgur.com/z2dJs40.png',
  'Sorcery': 'https://i.imgur.com/2HtdLXw.png',
  'Alchemy': 'https://i.imgur.com/E9cmtKv.png',
  'Enchantment': 'https://i.imgur.com/Mn4wIH2.png',
  'Druidry': 'https://i.imgur.com/WP7F6ou.png',
  'Thaumaturgy': 'https://i.imgur.com/oEa7XMn.png',
  'Necromancy': 'https://i.imgur.com/wYbpnr4.png',
};

const familiarDescriptions: { [key: string]: string } = {
    'Conjuring': 'Summoned from another realm',
    'Sorcery': 'Imbued with powerful magic',
    'Alchemy': 'Transmuted from one substance to another',
    'Enchantment': 'Imbued with magical properties',
    'Druidry': 'Imbued with the power of nature',
    'Thaumaturgy': 'Imbued with miraculous powers',
    'Necromancy': 'Imbued with the power of the dead',
    };

const familiarNames: { [key: string]: string } = {
    'Conjuring': 'Summoner Fox',
    'Sorcery': 'Enchanted Owl',
    'Alchemy': 'Transmuted Serpent',
    'Enchantment': 'Magical Deer',
    'Druidry': 'Spirit Wolf',
    'Thaumaturgy': 'Miracle Phoenix',
    'Necromancy': 'Undead Raven',
    };

// Each school has one familiar at each of five prices. A dearer one gathers more of the school's reagent.
export const FAMILIAR_TIERS = [
  { cost: 5, gathers: 3 },
  { cost: 10, gathers: 4 },
  { cost: 15, gathers: 5 },
  { cost: 20, gathers: 6 },
  { cost: 25, gathers: 7 },
];

export const allFamiliars: Familiar[] = FAMILIAR_TIERS.flatMap(({ cost, gathers }, tierIndex) =>
  schools.map((power, schoolIndex) => ({
    id: `familiar${tierIndex * schools.length + schoolIndex + 1}`,
    name: familiarNames[power.name],
    description: familiarDescriptions[power.name],
    power,
    cost,
    gather: { ...noReagents(), [SCHOOL_REAGENTS[power.name]]: gathers },
    image: powerImages[power.name],
  })));
