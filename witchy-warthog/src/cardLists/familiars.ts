import { Familiar, ResourceOptions } from "../contexts/GameStateContext";
import { noReagents } from './reagents';
import { dealSchools } from './schools';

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

const assignRandomCost = (): number => {
    const cost = Math.floor(Math.random() * 3) + 1;
    return cost;
    };

const generateReagentCost = (): ResourceOptions => {
  const cost: ResourceOptions = noReagents();
  const resourceKeys = Object.keys(cost) as (keyof ResourceOptions)[];
  const numberOfPips = Math.floor(Math.random() * 3) + 1;

  for (let i = 0; i < numberOfPips; i += 1) {
    const resource = resourceKeys[Math.floor(Math.random() * resourceKeys.length)];
    cost[resource] += 1;
  }

  return cost;
};

const generateGatherBundle = (): ResourceOptions => {
  const bundle: ResourceOptions = noReagents();
  const resourceKeys = Object.keys(bundle) as (keyof ResourceOptions)[];

  for (let i = 0; i < 3; i += 1) {
    const resource = resourceKeys[Math.floor(Math.random() * resourceKeys.length)];
    bundle[resource] += 1;
  }

  return bundle;
};

const FAMILIAR_COUNT = 25;
const schools = dealSchools(FAMILIAR_COUNT);

export const allFamiliars: Familiar[] = Array.from({ length: FAMILIAR_COUNT }, (_, index) => {
    const id = `familiar${index + 1}`;
    const power = schools[index];
    return {
      id,
      name: familiarNames[power.name],
      description: familiarDescriptions[power.name],
      power: power,
      cost: assignRandomCost(),
      reagentCost: generateReagentCost(),
      gather: generateGatherBundle(),
      image: powerImages[power.name],
    };
  });

// The rulebook puts 2 face up at a time (pages 6 and 7).
export const familiarsOnOffer: Familiar[] = allFamiliars.slice(0, 2);
export const familiarDeck: Familiar[] = allFamiliars.slice(2);
  
