import { CURIOS, type CurioShelf } from '../merchant';
import { POTIONS } from '../potions';
import { COMPANIONS } from './familiars';
import { growthOf, MAX_LEVEL } from './growth';
import { BOOK_SIZE, collectedTotal, QUEST_CHAPTER, collectedIn, type Spellbook } from './spellbook';
import type { PlayerStats } from './stats';

// Trophies for finishing a collection. They are worked out from what the player has, so nothing is saved, and
// whoever already has everything gets one right away. Like the hidden trophies, they give no Renown.

export interface Belongings {
  stats: PlayerStats;
  potions?: string[];
  curios?: CurioShelf;
  book?: Spellbook | null;
}

export interface Collection {
  // Also names its relic, art/painted/relic-<id>.svg.
  id: 'all-potions' | 'all-curios' | 'all-cards' | 'all-quests' | 'familiar-legend';
  name: string;
  description: string;
  goal: number;
  progress: (belongings: Belongings) => number;
}

export const COLLECTIONS: Collection[] = [
  { id: 'all-potions', name: 'Bit of Everything', description: `Brew all ${POTIONS.length} potions.`, goal: POTIONS.length, progress: ({ potions = [] }) => POTIONS.filter(({ id }) => potions.includes(id)).length },
  { id: 'all-curios', name: 'Valued Customer', description: `Own all ${CURIOS.length} of the merchant’s gifts.`, goal: CURIOS.length, progress: ({ curios = {} }) => CURIOS.filter(({ id }) => id in curios).length },
  { id: 'all-cards', name: 'Cover to Cover', description: `Collect all ${BOOK_SIZE} cards in your spellbook.`, goal: BOOK_SIZE, progress: ({ book }) => collectedTotal(book ?? {}) },
  { id: 'all-quests', name: 'Keeper of Secrets', description: `Complete all ${QUEST_CHAPTER.entries.length} secret quests.`, goal: QUEST_CHAPTER.entries.length, progress: ({ book }) => collectedIn(book ?? {}, QUEST_CHAPTER.entries) },
  { id: 'familiar-legend', name: 'Best Friends Forever', description: 'Raise a familiar until it is Legendary.', goal: MAX_LEVEL, progress: ({ stats }) => Math.max(...COMPANIONS.map(({ id }) => growthOf(stats, id).level)) },
];

export const collectionOf = (id: Collection['id']) => COLLECTIONS.find(collection => collection.id === id)!;
export const isComplete = (collection: Collection, belongings: Belongings) => collection.progress(belongings) >= collection.goal;
