import { HOLIDAYS, holidayDates } from '../holidays';
import type { PlayerStats } from './stats';

// Lasting rewards. "Badges" belong to a player's profile. "Achievements" are the 10 VP tiles inside one game.
// Badges, Renown and ranks are all worked out from a player's stats, so a badge added later
// is awarded straight away to everyone who already earned it.

export interface Badge {
  // Also names its potion or relic, in components/WizardRoom/Relic.tsx.
  id: string;
  name: string;
  description: string;
  goal: number;
  progress: (stats: PlayerStats) => number;
}

const played = (stats: PlayerStats) => stats.online.played + stats.solo.played;
const bestScore = (stats: PlayerStats) => Math.max(stats.online.bestScore, stats.solo.bestScore);

export const BADGES: Badge[] = [
  { id: 'first-game', name: 'First Tracks', description: 'Finish a game.', goal: 1, progress: played },
  { id: 'games-10', name: 'Coven Regular', description: 'Finish 10 games.', goal: 10, progress: played },
  { id: 'games-50', name: 'Forest Elder', description: 'Finish 50 games.', goal: 50, progress: played },
  { id: 'online-win', name: 'Top Hog', description: 'Win an online game.', goal: 1, progress: s => s.online.wins },
  { id: 'online-wins-10', name: 'Tusk and Triumph', description: 'Win 10 online games.', goal: 10, progress: s => s.online.wins },
  { id: 'streak-3', name: 'Hog Wild', description: 'Win 3 online games in a row.', goal: 3, progress: s => s.bestWinStreak },
  { id: 'full-table', name: 'Full Cauldron', description: 'Finish an online game with 4 players.', goal: 1, progress: s => s.fullTables },
  { id: 'solo-win', name: 'Lone Wizard', description: 'Win a solo game.', goal: 1, progress: s => s.solo.wins },
  { id: 'solo-expert', name: 'Outfoxed the Expert', description: 'Win a solo game against an Expert AI player.', goal: 1, progress: s => s.soloWinsByDifficulty.expert ?? 0 },
  { id: 'score-100', name: 'Bright Spark', description: 'Score 100 VP in one game.', goal: 100, progress: bestScore },
  { id: 'score-200', name: 'Arcane Glory', description: 'Score 200 VP in one game.', goal: 200, progress: bestScore },
  { id: 'spells-25', name: 'Ink-Stained', description: 'Cast 25 spells.', goal: 25, progress: s => s.totals.spellsCast },
  { id: 'towers-50', name: 'Skyline', description: 'Build 50 towers.', goal: 50, progress: s => s.totals.towers },
  { id: 'wizards-50', name: 'Headmaster', description: 'Recruit 50 wizards.', goal: 50, progress: s => s.totals.wizards },
  { id: 'familiars-50', name: 'Creature Comforts', description: 'Summon 50 familiars.', goal: 50, progress: s => s.totals.familiars },
  { id: 'treasures-25', name: 'Truffle Hunter', description: 'Bring 25 treasures out of the dungeon.', goal: 25, progress: s => s.totals.treasures },
  { id: 'tiles-20', name: 'Overachiever', description: 'Claim 20 achievement tiles during games.', goal: 20, progress: s => s.totals.achievementTiles },
  { id: 'all-kingdoms', name: 'Six Crowns', description: 'Finish a game as each of the 6 kingdoms.', goal: 6, progress: s => Object.keys(s.kingdoms).length },
  { id: 'campaign', name: 'Hat Trick', description: 'Win all 10 chapters of the story.', goal: 10, progress: s => Object.keys(s.campaign ?? {}).length },
  { id: 'queen', name: 'Unhorsed', description: 'Beat Queen Glitterhoof together with friends.', goal: 1, progress: s => Object.values(s.queens ?? {}).reduce((sum, wins) => sum + wins, 0) },
  { id: 'daily-win', name: 'Carpe Hog', description: 'Win a daily challenge.', goal: 1, progress: s => s.dailyWins ?? 0 },
  ...HOLIDAYS.map((holiday): Badge => ({
    id: `holiday-${holiday.id}`,
    name: holiday.badge,
    description: `Win the ${holiday.name} challenge, ${holidayDates(holiday)}.`,
    goal: 1,
    progress: s => s.holidays?.[holiday.id] ?? 0,
  })),
];

export const earnedBadges = (stats: PlayerStats) => BADGES.filter(badge => badge.progress(stats) >= badge.goal);

// Online games are worth more, because other people have to show up for them.
const RENOWN = { onlineGame: 20, onlineWin: 20, soloGame: 10, soloWin: 5, badge: 25 };

// Without badges. Familiars grow by this too.
export const gameRenownOf = (stats: PlayerStats) =>
  stats.online.played * RENOWN.onlineGame +
  stats.online.wins * RENOWN.onlineWin +
  stats.solo.played * RENOWN.soloGame +
  stats.solo.wins * RENOWN.soloWin;

export const renownOf = (stats: PlayerStats) => gameRenownOf(stats) + earnedBadges(stats).length * RENOWN.badge;

export const RANKS = [
  { name: 'Piglet Apprentice', renown: 0 },
  { name: 'Hedge Witch', renown: 100 },
  { name: 'Bristleback Mage', renown: 300 },
  { name: 'Tusked Sorcerer', renown: 700 },
  { name: 'Archwarthog', renown: 1500 },
];

export const rankOf = (stats: PlayerStats) => {
  const renown = renownOf(stats);
  const index = RANKS.filter(rank => rank.renown <= renown).length - 1;
  return { ...RANKS[index], renown, next: RANKS[index + 1] ?? null };
};

export interface Unlockable {
  id: string;
  // The rank or badge name that unlocks it. Missing on the ones that everyone starts with.
  unlockedBy?: string;
}

export interface Avatar extends Unlockable {
  name: string;
}

// Faces from the cards. Each needs a picture with the same id, see art/avatars.py.
export const AVATARS: Avatar[] = [
  { id: 'warthog', name: 'Startled Warthog' },
  { id: 'monkey-mesmerist', name: 'Monkey Mesmerist' },
  { id: 'tiger-telekinetic', name: 'Tiger Telekinetic' },
  { id: 'sloth-sorcerer', name: 'Sloth Sorcerer' },
  { id: 'raccoon-runemaster', name: 'Raccoon Runemaster' },
  { id: 'xerus-xenomancer', name: 'Xerus Xenomancer' },
  { id: 'quokka-quantumist', name: 'Quokka Quantumist' },
  { id: 'salmon-sorcerer', name: 'Salmon Sorcerer' },
  { id: 'bear-battlemage', name: 'Bear Battlemage' },
  { id: 'kangaroo-kinetist', name: 'Kangaroo Kinetist', unlockedBy: 'First Tracks' },
  { id: 'owl-oracle', name: 'Owl Oracle', unlockedBy: 'Hedge Witch' },
  { id: 'vulture-vexer', name: 'Vulture Vexer', unlockedBy: 'Hedge Witch' },
  { id: 'ghost', name: 'Lonely Ghost', unlockedBy: 'Lone Wizard' },
  { id: 'miracle-phoenix', name: 'Miracle Phoenix', unlockedBy: 'Top Hog' },
  { id: 'penguin-pyrotechnician', name: 'Penguin Pyrotechnician', unlockedBy: 'Bright Spark' },
  { id: 'goblin', name: 'Goblin', unlockedBy: 'Full Cauldron' },
  { id: 'undead-raven', name: 'Undead Raven', unlockedBy: 'Coven Regular' },
  { id: 'spell-book', name: 'Spell Book', unlockedBy: 'Ink-Stained' },
  { id: 'dragon-druid', name: 'Dragon Druid', unlockedBy: 'Bristleback Mage' },
  { id: 'narwhal-necromancer', name: 'Narwhal Necromancer', unlockedBy: 'Bristleback Mage' },
  { id: 'summoner-fox', name: 'Summoner Fox', unlockedBy: 'Outfoxed the Expert' },
  { id: 'yak-yeller', name: 'Yak Yeller', unlockedBy: 'Hog Wild' },
  { id: 'zebra-zapper', name: 'Zebra Zapper', unlockedBy: 'Overachiever' },
  { id: 'treasure', name: 'Treasure Hoard', unlockedBy: 'Truffle Hunter' },
  { id: 'lion-luminator', name: 'Lion Luminator', unlockedBy: 'Six Crowns' },
  { id: 'unicorn-usurper', name: 'Unicorn Usurper', unlockedBy: 'Tusked Sorcerer' },
  { id: 'vampire', name: 'Vampire', unlockedBy: 'Tusked Sorcerer' },
  { id: 'giraffe-geomancer', name: 'Giraffe Geomancer', unlockedBy: 'Skyline' },
  { id: 'magical-deer', name: 'Magical Deer', unlockedBy: 'Creature Comforts' },
  { id: 'elephant-enchanter', name: 'Elephant Enchanter', unlockedBy: 'Headmaster' },
  { id: 'walrus-warlock', name: 'Walrus Warlock', unlockedBy: 'Tusk and Triumph' },
  { id: 'enchanted-owl', name: 'Enchanted Owl', unlockedBy: 'Arcane Glory' },
  { id: 'spirit-wolf', name: 'Spirit Wolf', unlockedBy: 'Forest Elder' },
  { id: 'transmuted-serpent', name: 'Transmuted Serpent', unlockedBy: 'Archwarthog' },
  { id: 'reaper', name: 'Reaper', unlockedBy: 'Archwarthog' },
  { id: 'wise-warthog', name: 'Wise Warthog', unlockedBy: 'Hat Trick' },
];

// Avatars used to be emoji, and profiles that picked one still have its id. Each became the closest card
// that is unlocked in the same way, so nobody loses what they earned.
export const FORMER_AVATARS: Record<string, string> = {
  wizard: 'monkey-mesmerist',
  cat: 'tiger-telekinetic',
  frog: 'sloth-sorcerer',
  mushroom: 'raccoon-runemaster',
  moon: 'xerus-xenomancer',
  owl: 'owl-oracle',
  lizard: 'dragon-druid',
  unicorn: 'unicorn-usurper',
  dragon: 'transmuted-serpent',
  crystal: 'ghost',
  trophy: 'miracle-phoenix',
  gem: 'treasure',
  crown: 'lion-luminator',
};

// Every rank reached and badge earned can also be worn as a title.
export const unlockedTitles = (stats: PlayerStats) => [
  ...RANKS.filter(rank => rank.renown <= renownOf(stats)).map(rank => rank.name),
  ...earnedBadges(stats).map(badge => badge.name),
];

export const ALL_TITLES = [...RANKS, ...BADGES].map(({ name }) => name);

export const isUnlocked = ({ unlockedBy }: Unlockable, stats: PlayerStats) =>
  !unlockedBy || unlockedTitles(stats).includes(unlockedBy);

// Says how to earn a rank or badge.
export const howToUnlock = (name: string) => {
  const rank = RANKS.find(entry => entry.name === name);
  return rank ? `Reach ${rank.renown} Renown.` : BADGES.find(badge => badge.name === name)?.description ?? '';
};

// Checked when shown, so a profile can't display something its stats haven't unlocked.
export const shownAvatar = (avatarId: string, stats: PlayerStats): Avatar => {
  const id = FORMER_AVATARS[avatarId] ?? avatarId;
  return AVATARS.find(avatar => avatar.id === id && isUnlocked(avatar, stats)) ?? AVATARS[0];
};

export const shownTitle = (title: string, stats: PlayerStats) =>
  unlockedTitles(stats).includes(title) ? title : rankOf(stats).name;
