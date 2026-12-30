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

// AI players who go for theirs meet it in 30 to 70% of games, and in 10 to 40% without trying.
// The harder ones, casting spells and keeping gold, are at 10 to 30%.
export const SECRET_QUESTS: SecretQuest[] = [
  ...schools.map(({ id, name }): SecretQuest => ({
    id: `court-${id}`,
    title: COURT_TITLES[id],
    description: `End with 3 ${name} wizards and towers.`,
    goal: 3,
    count: ({ wizards, towers }) => countBySchool([...wizards, ...towers])[name] ?? 0,
  })),
  { id: 'grand-council', title: 'The Grand Council', description: 'End with wizards from 6 different schools.', goal: 6, count: ({ wizards }) => schoolsIn(wizards) },
  { id: 'motley-skyline', title: 'The Motley Skyline', description: 'End with towers from 5 different schools.', goal: 5, count: ({ towers }) => schoolsIn(towers) },
  { id: 'menagerie', title: 'The Menagerie', description: 'End with familiars from 4 different schools.', goal: 4, count: ({ familiars }) => schoolsIn(familiars) },
  { id: 'spell-weaver', title: 'The Spell Weaver', description: 'Cast 3 spells.', goal: 3, count: ({ spells }) => spells.filter(({ isCast }) => isCast).length },
  { id: 'relic-hunter', title: 'The Relic Hunter', description: 'End with 2 items from the dungeon.', goal: 2, count: itemsOf },
  {
    id: 'full-house', title: 'The Full House', description: 'End with 3 wizards, 3 towers and 3 familiars.', goal: 9,
    count: ({ wizards, towers, familiars }) => [wizards, towers, familiars].reduce((sum, cards) => sum + Math.min(3, cards.length), 0),
  },
  { id: 'dragon-hoard', title: 'The Dragon’s Hoard', description: 'End with 10 gold.', goal: 10, count: ({ resources }) => resources.gold, isSpent: true },
  { id: 'deep-well', title: 'The Deep Well', description: 'End with 60 mana.', goal: 60, count: ({ resources }) => resources.mana, isSpent: true },
  {
    id: 'full-pantry', title: 'The Full Pantry', description: 'End with 6 different reagents.', goal: 6,
    count: ({ resources }) => REAGENTS.filter(reagent => resources[reagent] > 0).length, isSpent: true,
  },
];

// Gives everyone a different quest. Mutates the given state.
export const dealSecretQuests = (state: GameState) => {
  const quests = shuffleArray(SECRET_QUESTS);
  state.players.forEach((player, index) => { player.secretQuest = quests[index % quests.length].id; });
};

export const secretQuestOf = ({ secretQuest }: Player): SecretQuest | undefined => SECRET_QUESTS.find(({ id }) => id === secretQuest);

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
