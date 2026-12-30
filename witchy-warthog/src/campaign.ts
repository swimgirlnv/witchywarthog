import type { AiDifficulty } from './ai/difficulty';
import type { GameOptions, GameState } from './contexts/GameStateContext';
import type { HouseRuleId } from './houseRules';
import { calculateFinalScores } from './scoring';

// The story: Queen Glitterhoof stole the warthog's hat, and its nine stars flew off to the other wizards. Each chapter
// is a solo game with a twist. Winning it brings a star back, and all nine open the way to the queen.

export interface Chapter {
  // Saved in player stats, so it must never change.
  id: string;
  title: string;
  // Ids from ai/characters.ts, one or two of them and never from the same kingdom.
  rivals: { id: string; difficulty: AiDifficulty }[];
  // Told by the warthog.
  before: string;
  after: string;
  rules: HouseRuleId[];
  // The last round, so that a chapter doesn't take all evening.
  rounds: number;
  // What the rivals start with on top of the usual.
  headStart?: { mana?: number; gold?: number };
  // Extra mana for the player.
  gift?: number;
  // Where it is on the map, in percent of the picture.
  x: number;
  y: number;
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'garden',
    title: 'The Grumpy Garden',
    rivals: [{ id: 'grumbleroot', difficulty: 'beginner' }],
    before: 'My hat! That unicorn took it right off my head, and its nine stars flew all over the valley. One came down in Old Grumbleroot’s mushroom bed. He says it is a turnip now.',
    after: 'That’s one! It smells of compost, but it still shines.',
    rules: ['richHarvest'],
    rounds: 15,
    x: 17, y: 88,
  },
  {
    id: 'stairs',
    title: 'The Squeaky Stairs',
    rivals: [{ id: 'clankalot', difficulty: 'beginner' }],
    before: 'Sir Clankalot found a star and wears it as a medal for bravery. He left the dungeon door open behind him. Bravely, I’m sure.',
    after: 'He cried when he gave it back. Now he needs oil.',
    rules: ['openDungeon'],
    rounds: 15,
    x: 32, y: 80,
  },
  {
    id: 'library',
    title: 'The Forgotten Library',
    rivals: [{ id: 'wisp', difficulty: 'medium' }],
    before: 'Professor Wisp has been using my star as a bookmark. He can’t remember which book. He can’t remember which library, either, so all the doors are open.',
    after: 'Page 394. It was a cookbook.',
    rules: ['freeResearch'],
    rounds: 18,
    x: 23, y: 69,
  },
  {
    id: 'ballroom',
    title: 'The Toad’s Ballroom',
    rivals: [{ id: 'croak', difficulty: 'medium' }],
    before: 'Baron von Croak pinned a star to his cape, and tonight he is throwing a ball in its honor. There is a purse of gold for every duel. He expects to win them all.',
    after: 'He says it never matched his eyes anyway.',
    rules: ['duelPrize'],
    rounds: 20,
    x: 37, y: 69,
  },
  {
    id: 'castle',
    title: 'Dinner at Midnight',
    rivals: [{ id: 'nocturne', difficulty: 'medium' }],
    before: 'Count Nocturne gave a star to his favorite bat for its birthday. The party is still going, and every guest brings presents. Mind the punch.',
    after: 'The bat got a new bell. Everyone is happy, and that makes five!',
    rules: ['familiarGifts'],
    rounds: 20,
    x: 51, y: 63,
  },
  {
    id: 'hourglass',
    title: 'The Last Appointment',
    rivals: [{ id: 'grimm', difficulty: 'advanced' }],
    before: 'Mr. Grimm keeps a star in his hourglass, where the sand should be. He will see us now, but not for long. He never sees anyone for long.',
    after: 'He shook my hoof and said “until next time”. I didn’t care for that.',
    rules: ['shortGame'],
    rounds: 10,
    x: 64, y: 69,
  },
  {
    id: 'storm',
    title: 'Thunder on Bin Night',
    rivals: [{ id: 'zephyra', difficulty: 'medium' }, { id: 'bramble', difficulty: 'medium' }],
    before: 'Bramble borrowed a star. Zephyra wants it for her storm. Neither will let go, and there is lightning in the market.',
    after: 'It was in the bin all along. Two more to go!',
    rules: ['storm'],
    rounds: 20,
    x: 72, y: 80,
  },
  {
    id: 'cookies',
    title: 'Cookies and Claws',
    rivals: [{ id: 'hexwick', difficulty: 'advanced' }, { id: 'snaggle', difficulty: 'medium' }],
    before: 'Granny Hexwick baked a star into a cookie and sold it to Snaggle. Now they both have full purses, and neither one will say who has the star. Don’t eat anything.',
    after: 'I ate something. Worth it.',
    rules: ['duelPrize'],
    headStart: { gold: 3 },
    rounds: 20,
    x: 84, y: 57,
  },
  {
    id: 'prophecy',
    title: 'The Prophecy of Pip',
    rivals: [{ id: 'mirabel', difficulty: 'advanced' }, { id: 'pip', difficulty: 'medium' }],
    before: 'Madame Mirabel saw us coming and gave the last star to her new pupil, Pip. The two of them have been hanging up medals all morning. Pip wants every single one.',
    after: 'Nine stars! Pip asked for my autograph. Now, about my hat.',
    rules: ['manyMedals'],
    rounds: 20,
    x: 73, y: 43,
  },
  {
    id: 'throne',
    title: 'The Stolen Hat',
    rivals: [{ id: 'glitterhoof', difficulty: 'expert' }],
    before: 'There she is, with my hat on top of her crown. It’s a wild hat, and it won’t sit still for a unicorn. It will change the rules whenever it likes. The nine stars are with you. For the hat!',
    after: 'It fits! It still fits! The hat is home, the valley is safe, and the queen has been given a very nice bonnet. Thank you, my friend.',
    rules: ['wildHat'],
    gift: 10,
    rounds: 24,
    x: 77.5, y: 17,
  },
];

export const LAST_CHAPTER = CHAPTERS[CHAPTERS.length - 1];

export const chapterOf = ({ campaign }: Pick<GameState, 'campaign'>) => CHAPTERS.find(({ id }) => id === campaign);

export const isOpen = (chapter: Chapter, won: string[]) =>
  CHAPTERS.slice(0, CHAPTERS.indexOf(chapter)).every(({ id }) => won.includes(id));

// Where the story goes on: the first chapter that isn't won yet, or the last one once all are.
export const nextChapter = (won: string[]) => CHAPTERS.find(({ id }) => !won.includes(id)) ?? LAST_CHAPTER;

export const chapterOptions = ({ id, rules, rounds, headStart, gift }: Chapter): GameOptions => ({
  houseRules: rules, roundLimit: rounds, campaign: id, headStart, gift,
});

// The chapter that a finished game won for this player, if any. Sharing first place counts.
export const wonChapter = (state: GameState, playerId: string | null): Chapter | undefined => {
  if (!state.gameEnded || state.endedEarly) return undefined;
  const isWinner = calculateFinalScores(state).some(({ player, rank }) => rank === 1 && player.id === playerId && !player.aiDifficulty);
  return isWinner ? chapterOf(state) : undefined;
};
