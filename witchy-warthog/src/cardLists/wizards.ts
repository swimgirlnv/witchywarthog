import { Wizard } from "../contexts/GameStateContext";
import { dealSchools } from './schools';

// The printed game has 28 wizards, 4 of each school, and every wizard of a school looks the same.
// These are this game's own characters, and the first seven appear twice.
const CHARACTERS = [
  { name: 'Salmon Sorcerer', description: 'A wise wizard', image: 'https://i.imgur.com/Vj8FHHb.png' },
  { name: 'Bear Battlemage', description: 'A fiery wizard', image: 'https://i.imgur.com/w1wEqgi.png' },
  { name: 'Dragon Druid', description: 'A gentle wizard', image: 'https://i.imgur.com/PrIQBeq.png' },
  { name: 'Giraffe Geomancer', description: 'An earthy wizard', image: 'https://i.imgur.com/su0yEJo.png' },
  { name: 'Elephant Enchanter', description: 'A magical wizard', image: 'https://i.imgur.com/Y45fnl6.png' },
  { name: 'Kangaroo Kinetist', description: 'A kinetic wizard', image: 'https://i.imgur.com/8WEfZnN.png' },
  { name: 'Lion Luminator', description: 'A radiant wizard', image: 'https://i.imgur.com/CIYwdPF.png' },
  { name: 'Monkey Mesmerist', description: 'A mesmerizing wizard', image: 'https://i.imgur.com/GHDEf9X.png' },
  { name: 'Narwhal Necromancer', description: 'A spooky wizard', image: 'https://i.imgur.com/BqIMxiH.png' },
  { name: 'Owl Oracle', description: 'A wise wizard', image: 'https://i.imgur.com/ymkBQq5.png' },
  { name: 'Penguin Pyrotechnician', description: 'An explosive wizard', image: 'https://i.imgur.com/UtuPuWa.png' },
  { name: 'Quokka Quantumist', description: 'A quantum wizard', image: 'https://i.imgur.com/Ow9uRmr.png' },
  { name: 'Raccoon Runemaster', description: 'A runic wizard', image: 'https://i.imgur.com/0zqogTq.png' },
  { name: 'Sloth Sorcerer', description: 'A slow wizard', image: 'https://i.imgur.com/GomZGAi.png' },
  { name: 'Tiger Telekinetic', description: 'A telekinetic wizard', image: 'https://i.imgur.com/aDqoseD.png' },
  { name: 'Unicorn Usurper', description: 'A usurping wizard', image: 'https://i.imgur.com/InZdeFY.png' },
  { name: 'Vulture Vexer', description: 'A vexing wizard', image: 'https://i.imgur.com/GePbOFg.png' },
  { name: 'Walrus Warlock', description: 'A warlike wizard', image: 'https://i.imgur.com/wRL5JpH.png' },
  { name: 'Xerus Xenomancer', description: 'An alien wizard', image: 'https://i.imgur.com/2VLf9V2.png' },
  { name: 'Yak Yeller', description: 'A loud wizard', image: 'https://i.imgur.com/hkxNKhO.png' },
  { name: 'Zebra Zapper', description: 'A zapping wizard', image: 'https://i.imgur.com/8jQbB9X.png' },
];

const WIZARD_COUNT = 28;

// Every game deals the schools anew, so that chance alone, and never the last page load, decides who gets which.
export const dealWizards = (): Wizard[] => {
  const schools = dealSchools(WIZARD_COUNT);
  return schools.map((power, index) => ({
    ...CHARACTERS[index % CHARACTERS.length],
    id: `wizard${index + 1}`,
    power,
  }));
};

export const allWizards: Wizard[] = dealWizards();
