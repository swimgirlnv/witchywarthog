import type { GameState, Player } from './contexts/GameStateContext';
import { REAGENTS } from './cardLists/reagents';
import { schools } from './cardLists/schools';
import { shuffleArray } from './cardLists/shuffle';
import { countBySchool } from './scoring';

// The goals of the house rule Secret Quests. Each player has one, kept in player.secretQuest by its id.
// Only its owner may see it before the game is over, so nothing that shows a player to the others may give it away.
// Not to be confused with quest.ts, which is about the solo games of the story and holidays.

export const SECRET_QUEST_VP = 10;

export interface SecretQuest {
  // Saved in games, so it must never change.
  id: string;
  title: string;
  description: string;
  goal: number;
  count: (player: Player) => number;
  // Set when it is about something that players spend, so that what they have halfway says little about the end.
  isSpent?: true;
}

const schoolsIn = (cards: { power: { name: string } }[]) => Object.keys(countBySchool(cards)).length;
const itemsOf = ({ dungeonTreasures }: Player) => dungeonTreasures.filter(({ type }) => type === 'item').length;

const COURT_TITLES: Record<string, string> = {
  conjuring: 'The Conjured Court',
  sorcery: 'The Sorcerers’ Circle',
  alchemy: 'The Golden Laboratory',
  enchantment: 'The Enchanted Quarter',
  druidry: 'The Sacred Grove',
  thaumaturgy: 'The Clockwork Guild',
  necromancy: 'The Midnight Crypt',
};

interface Design extends Pick<SecretQuest, 'id' | 'title' | 'isSpent'> {
  count: (player: Player, goal: number) => number;
  // In a game of full length, and in one that ends after a few rounds.
  goals: [full: number, short: number];
  describe: (goal: number) => string;
}

const DESIGNS: Design[] = [
  ...schools.map(({ id, name }): Design => ({
    id: `court-${id}`,
    title: COURT_TITLES[id],
    goals: [3, 2],
    describe: goal => `End with ${goal} ${name} wizards or towers.`,
    count: ({ wizards, towers }) => countBySchool([...wizards, ...towers])[name] ?? 0,
  })),
  { id: 'grand-council', title: 'The Grand Council', goals: [6, 4], describe: goal => `End with wizards from ${goal} different schools.`, count: ({ wizards }) => schoolsIn(wizards) },
  { id: 'motley-skyline', title: 'The Motley Skyline', goals: [5, 3], describe: goal => `End with towers from ${goal} different schools.`, count: ({ towers }) => schoolsIn(towers) },
  { id: 'menagerie', title: 'The Menagerie', goals: [4, 2], describe: goal => `End with familiars from ${goal} different schools.`, count: ({ familiars }) => schoolsIn(familiars) },
  { id: 'spell-weaver', title: 'The Spell Weaver', goals: [3, 2], describe: goal => `Cast ${goal} spells.`, count: ({ spells }) => spells.filter(({ isCast }) => isCast).length },
  { id: 'relic-hunter', title: 'The Relic Hunter', goals: [2, 2], describe: goal => `End with ${goal} items from the dungeon.`, count: itemsOf },
  {
    id: 'full-house', title: 'The Full House', goals: [9, 6], describe: goal => `End with ${goal / 3} wizards, ${goal / 3} towers and ${goal / 3} familiars.`,
    count: ({ wizards, towers, familiars }, goal) => [wizards, towers, familiars].reduce((sum, cards) => sum + Math.min(goal / 3, cards.length), 0),
  },
  { id: 'dragon-hoard', title: 'The Dragon’s Hoard', goals: [10, 5], describe: goal => `End with ${goal} gold.`, count: ({ resources }) => resources.gold, isSpent: true },
  { id: 'deep-well', title: 'The Deep Well', goals: [60, 50], describe: goal => `End with ${goal} mana.`, count: ({ resources }) => resources.mana, isSpent: true },
  {
    id: 'full-pantry', title: 'The Full Pantry', goals: [6, 6], describe: goal => `End with ${goal} different reagents.`,
    count: ({ resources }) => REAGENTS.filter(reagent => resources[reagent] > 0).length, isSpent: true,
  },
];

const SHORT = '-short';
// The same quest in a game of full length.
export const fullQuestId = (id: string) => (id.endsWith(SHORT) ? id.slice(0, -SHORT.length) : id);

const questsFor = (length: 0 | 1): SecretQuest[] => DESIGNS.map(({ goals, describe, id, count, ...rest }) => {
  const goal = goals[length];
  return { ...rest, id: length === 0 ? id : `${id}${SHORT}`, goal, description: describe(goal), count: player => count(player, goal) };
});

export const SECRET_QUESTS = questsFor(0);
export const SHORT_SECRET_QUESTS = questsFor(1);
const ALL_QUESTS = new Map([...SECRET_QUESTS, ...SHORT_SECRET_QUESTS].map(quest => [quest.id, quest]));

// A quick game and Borrowed Time are over by then.
const SHORT_ROUNDS = 14;

// Gives everyone a different quest. Mutates the given state.
export const dealSecretQuests = (state: GameState) => {
  const quests = shuffleArray(state.roundLimit && state.roundLimit <= SHORT_ROUNDS ? SHORT_SECRET_QUESTS : SECRET_QUESTS);
  state.players.forEach((player, index) => { player.secretQuest = quests[index % quests.length].id; });
};

export const questById = (id: string): SecretQuest | undefined => ALL_QUESTS.get(id);
export const shortQuestOf = (id: string): SecretQuest | undefined => ALL_QUESTS.get(`${id}${SHORT}`);

export const secretQuestOf = ({ secretQuest }: Player): SecretQuest | undefined => ALL_QUESTS.get(secretQuest ?? '');

// From 0 to 1.
export const secretQuestProgress = (player: Player) => {
  const quest = secretQuestOf(player);
  return quest ? Math.min(1, quest.count(player) / quest.goal) : 0;
};

export const secretQuestVp = (player: Player) => (secretQuestProgress(player) >= 1 ? SECRET_QUEST_VP : 0);

// The same players, with only this one's quest still there.
export const hideSecretQuests = (players: Player[], ownerId?: string): Player[] =>
  players.map(player => {
    if (!player.secretQuest || player.id === ownerId) return player;
    const { secretQuest: _hidden, ...rest } = player;
    return rest;
  });
