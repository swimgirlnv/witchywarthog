import type { GameState, Player } from '../contexts/GameStateContext';
import { dungeonCards } from '../cardLists/dungeon';
import { allFamiliars } from '../cardLists/familiars';
import { WILD, schools } from '../cardLists/schools';
import { allSpells } from '../cardLists/spells';
import { allTowers } from '../cardLists/towers';
import { allWizards } from '../cardLists/wizards';
import { fullQuestId, SECRET_QUESTS, secretQuestVp } from '../secretQuests';
import type { AnyCard } from '../components/ui/GameCard';

// The album of every card a player has played, with the secret quests they completed at the back. The saved book only holds card ids and when each was first played.

export type BookEntry =
  | (AnyCard & { id: string })
  | { id: string; kind: 'treasure'; card: { name: string; image: string } }
  | { id: string; kind: 'quest'; card: { name: string } };

export interface Chapter {
  id: string;
  title: string;
  // The school whose emblem marks the chapter.
  school?: string;
  entries: BookEntry[];
}

export type BookPage =
  | { kind: 'cover' }
  | { kind: 'title' }
  | { kind: 'cards'; chapter: Chapter; entries: BookEntry[]; isFirst: boolean }
  | { kind: 'blank' };

// When each card was first played, in milliseconds.
export type Spellbook = Record<string, number>;

export const CARDS_PER_PAGE = 6;

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Copies of a card share one place in the book. Wizards and towers get a random school each game, so only their names count.
const entryId = (item: Pick<BookEntry, 'kind'> & { card: { name: string; power?: { name: string } } }) =>
  item.kind === 'spell' ? `spell-${slug(item.card.power!.name)}-${slug(item.card.name)}` : `${item.kind}-${slug(item.card.name)}`;

const withId = <Item extends AnyCard | Omit<Extract<BookEntry, { kind: 'treasure' }>, 'id'>>(item: Item) =>
  ({ ...item, id: entryId(item) }) as BookEntry;

const once = (entries: BookEntry[]) => [...new Map(entries.map(entry => [entry.id, entry])).values()];
const byName = (entries: BookEntry[]) => once(entries).sort((a, b) => a.card.name.localeCompare(b.card.name));

const spellsOf = (school: string) =>
  once(allSpells.filter(card => card.power.name === school).map(card => withId({ kind: 'spell', card })));
const familiarOf = (school: string) =>
  once(allFamiliars.filter(card => card.power.name === school).map(card => withId({ kind: 'familiar', card })));

export const CHAPTERS: Chapter[] = [
  ...schools.map(({ id, name }) => ({ id, title: name, school: name, entries: [...spellsOf(name), ...familiarOf(name)] })),
  { id: 'wizards', title: 'Wizards', entries: byName(allWizards.map(card => withId({ kind: 'wizard', card }))) },
  { id: 'towers', title: 'Towers', entries: byName(allTowers.map(card => withId({ kind: 'tower', card }))) },
  {
    id: 'treasures',
    title: 'Treasures',
    entries: byName(dungeonCards.filter(card => card.type === 'item')
      .map(card => withId({ kind: 'treasure', card: { name: card.description, image: card.image } }))),
  },
  { id: WILD.id, title: 'Wild magic', school: WILD.name, entries: spellsOf(WILD.name) },
];

// Not cards, so they are counted apart. The full and the short version of a quest share one place.
const questEntryId = (questId: string) => `quest-${fullQuestId(questId)}`;
export const QUEST_CHAPTER: Chapter = {
  id: 'quests',
  title: 'Secret quests',
  entries: SECRET_QUESTS.map(({ id, title }) => ({ id: questEntryId(id), kind: 'quest', card: { name: title } })),
};
export const ALL_CHAPTERS = [...CHAPTERS, QUEST_CHAPTER];

const ENTRY_IDS = new Set(CHAPTERS.flatMap(chapter => chapter.entries.map(({ id }) => id)));
export const BOOK_SIZE = ENTRY_IDS.size;

const cardPages = (chapter: Chapter): BookPage[] => {
  const pages: BookPage[] = [];
  for (let start = 0; start < chapter.entries.length; start += CARDS_PER_PAGE) {
    pages.push({ kind: 'cards', chapter, entries: chapter.entries.slice(start, start + CARDS_PER_PAGE), isFirst: start === 0 });
  }
  // Every chapter starts on a left page.
  return pages.length % 2 === 0 ? pages : [...pages, { kind: 'blank' }];
};

// An even number of pages. Those with an even index are on the left.
export const PAGES: BookPage[] = [{ kind: 'cover' }, { kind: 'title' }, ...ALL_CHAPTERS.flatMap(cardPages)];

export const firstPageOf = (chapterId: string) =>
  PAGES.findIndex(page => page.kind === 'cards' && page.isFirst && page.chapter.id === chapterId);

// A spell that is only researched hasn't been played yet.
export const playedCards = (player: Pick<Player, 'spells' | 'wizards' | 'towers' | 'familiars' | 'dungeonTreasures'>): string[] => {
  const ids = [
    ...player.spells.filter(spell => spell.isCast).map(card => entryId({ kind: 'spell', card })),
    ...player.wizards.map(card => entryId({ kind: 'wizard', card })),
    ...player.towers.map(card => entryId({ kind: 'tower', card })),
    ...player.familiars.map(card => entryId({ kind: 'familiar', card })),
    ...player.dungeonTreasures.map(card => entryId({ kind: 'treasure', card: { name: card.description } })),
  ];
  // Gold isn't in the book, and neither are cards that older versions of the game had.
  return [...new Set(ids)].filter(id => ENTRY_IDS.has(id));
};

// The quest that a finished game completed for this player, if any.
export const wonQuests = (state: Pick<GameState, 'gameEnded' | 'endedEarly'>, player: Player): string[] =>
  (state.gameEnded && !state.endedEarly && player.secretQuest && secretQuestVp(player) > 0 ? [questEntryId(player.secretQuest)] : []);

export const isCollected = (book: Spellbook, id: string) => typeof book[id] === 'number';

export const collectedIn = (book: Spellbook, entries: BookEntry[]) => entries.filter(({ id }) => isCollected(book, id)).length;

export const collectedTotal = (book: Spellbook) =>
  CHAPTERS.reduce((sum, { entries }) => sum + collectedIn(book, entries), 0);

export const addedSince = (book: Spellbook, time: number, chapters = CHAPTERS) =>
  chapters.flatMap(({ entries }) => entries).filter(({ id }) => isCollected(book, id) && book[id] > time).length;
