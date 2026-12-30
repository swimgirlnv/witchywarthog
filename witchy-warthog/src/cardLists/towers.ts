import { Tower } from "../contexts/GameStateContext";
import { noReagents } from './reagents';
import { SCHOOL_REAGENTS, schools } from './schools';
import { shuffleArray } from './shuffle';

// This game's own towers. The printed game has 28, so the first six appear twice.
const DESIGNS = [
  { name: 'Crimson Bastion', description: 'A crimson fortress imbued with fire magic', image: 'https://i.imgur.com/jwUmGqI.png' },
  { name: 'Azure Keep', description: 'A lair of mystical blue energy', image: 'https://i.imgur.com/2TPro9X.png' },
  { name: 'Golden Spire', description: 'A towering golden structure of light', image: 'https://i.imgur.com/716fASE.png' },
  { name: 'Emerald Citadel', description: 'A citadel harnessing the power of nature', image: 'https://i.imgur.com/fVHcF7U.png' },
  { name: 'Violet Stronghold', description: 'A stronghold emanating violet arcane energy', image: 'https://i.imgur.com/VokYaB0.png' },
  { name: 'Amber Tower', description: 'A tower of amber that glows with ancient power', image: 'https://i.imgur.com/KfWv6k1.png' },
  { name: 'Ivory Fortress', description: 'A pristine fortress of pure ivory', image: 'https://i.imgur.com/CQt33dE.png' },
  { name: 'Obsidian Keep', description: 'A dark keep made of black obsidian', image: 'https://i.imgur.com/tUCZniM.png' },
  { name: 'Cerulean Spire', description: 'A spire reaching the sky with cerulean energy', image: 'https://i.imgur.com/AG4O2xF.png' },
  { name: 'Ruby Citadel', description: 'A citadel of rubies glowing with fierce power', image: 'https://i.imgur.com/rJJkbIt.png' },
  { name: 'Topaz Stronghold', description: 'A stronghold of topaz that sparkles brightly', image: 'https://i.imgur.com/gPB3VTt.png' },
  { name: 'Peridot Tower', description: 'A tower of green peridot infused with earth magic', image: 'https://i.imgur.com/UOz5s88.png' },
  { name: 'Amethyst Fortress', description: 'A fortress of amethyst filled with mystic power', image: 'https://i.imgur.com/zB1BKyK.png' },
  { name: 'Bone Keep', description: 'A keep constructed from ancient bones', image: 'https://i.imgur.com/AFkHzUP.png' },
  { name: 'Crystal Spire', description: 'A spire of pure crystal that shines brightly', image: 'https://i.imgur.com/5EeZzxV.png' },
  { name: 'Diamond Citadel', description: 'A citadel made of the hardest diamonds', image: 'https://i.imgur.com/ayUACbD.png' },
  { name: 'Ebony Stronghold', description: 'A stronghold crafted from dark ebony wood', image: 'https://i.imgur.com/cvcCIyQ.png' },
  { name: 'Frost Tower', description: 'A tower that emanates a chilling frost', image: 'https://i.imgur.com/e3Eat5q.png' },
  { name: 'Garnet Fortress', description: 'A fortress glowing with red garnet power', image: 'https://i.imgur.com/iR5mCbw.png' },
  { name: 'Horn Keep', description: 'A keep adorned with mystical horns', image: 'https://i.imgur.com/e8YnaXW.png' },
  { name: 'Iron Spire', description: 'A spire forged from the strongest iron', image: 'https://i.imgur.com/SQ9FYHa.png' },
  { name: 'Jade Citadel', description: 'A citadel made from green jade stone', image: 'https://i.imgur.com/2rE1G5j.png' },
];

// Each school has one tower at every price from 1 to 4: that much gold, or that many of the school's reagent.
export const TOWER_TIERS = [1, 2, 3, 4];

export const dealTowers = (): Tower[] => {
  const designs = shuffleArray([...DESIGNS, ...DESIGNS.slice(0, 6)]);
  return TOWER_TIERS.flatMap((tier, tierIndex) =>
    schools.map((power, schoolIndex) => {
      const number = tierIndex * schools.length + schoolIndex;
      return {
        ...designs[number],
        id: `tower${number + 1}`,
        power,
        cost: tier,
        reagentCost: { ...noReagents(), [SCHOOL_REAGENTS[power.name]]: tier },
      };
    }));
};

export const allTowers: Tower[] = dealTowers();
