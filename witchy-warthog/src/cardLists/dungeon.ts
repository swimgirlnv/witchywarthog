import type { DungeonCard, MonsterKind } from '../contexts/GameStateContext';

// The 53 dungeon cards of the printed game (rulebook page 5): 20 monsters, 21 gold, 10 items and 2 traps.
// Which monsters, items and gold amounts they are was read from photos of the cards in
// https://github.com/keithschaub/lizard-wizard-dashboard (engine/cards/dungeon_cards.json).

const TREASURE_IMAGE = 'https://i.imgur.com/Lu4BomI.png';
const TRAP_IMAGE = 'https://i.imgur.com/1sk4dDI.png';

const MONSTERS: Record<MonsterKind, { image: string; names: string[] }> = {
  Goblinoid: { image: 'https://i.imgur.com/aM39ntn.png', names: ['Goblin', 'Hobgoblin', 'Bugbear', 'Kobold', 'Orc'] },
  Undead: { image: 'https://i.imgur.com/uH2NLzg.png', names: ['Skeleton', 'Zombie', 'Ghoul', 'Vampire', 'Lich'] },
  Giant: { image: 'https://i.imgur.com/56UpjaA.png', names: ['Giant', 'Ogre', 'Troll', 'Golem', 'Great Dragon'] },
  'Dungeon Denizen': { image: 'https://i.imgur.com/zvjzhBr.png', names: ['Floating Eye', 'Gargoyle', 'Hydra', 'Manticore', 'Medusa'] },
};

const ITEMS = ['Dagger', 'Diamonds', 'Emeralds', 'Helm', 'Idol', 'Mask', 'Necklace', 'Ring', 'Rubies', 'Sword'];

const GOLD_CARDS = [{ value: 1, count: 13 }, { value: 2, count: 8 }];

const cardId = (name: string) => `dungeon-${name.toLowerCase().replace(/ /g, '-')}`;

const monsters: DungeonCard[] = (Object.keys(MONSTERS) as MonsterKind[]).flatMap(monsterKind =>
  MONSTERS[monsterKind].names.map(name => ({
    id: cardId(name), type: 'monster' as const, monsterKind, description: name, image: MONSTERS[monsterKind].image,
  })));

const gold: DungeonCard[] = GOLD_CARDS.flatMap(({ value, count }) =>
  Array.from({ length: count }, (_, index) => ({
    id: cardId(`gold ${value} ${index + 1}`), type: 'treasure' as const, description: 'Gold', image: TREASURE_IMAGE, value,
  })));

const items: DungeonCard[] = ITEMS.map(name => ({
  id: cardId(name), type: 'item' as const, description: name, image: TREASURE_IMAGE,
}));

// Traps are set aside at first (page 8). The Trap! spell puts them in.
export const dungeonCards: DungeonCard[] = [...monsters, ...gold, ...items];

export const TRAP_HITS = 2;
export const trapCards: DungeonCard[] = [1, 2].map(number => ({
  id: cardId(`trap ${number}`), type: 'trap', description: 'It\'s a trap!', image: TRAP_IMAGE,
}));
