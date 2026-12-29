import type { PlayerStats } from './stats';

// Lasting rewards. "Badges" belong to a player's profile. "Achievements" are the 10 VP tiles inside one game.
// Badges, Renown and ranks are all worked out from a player's stats, so a badge added later
// is awarded straight away to everyone who already earned it.

export interface Badge {
  id: string;
  icon: string;
  name: string;
  description: string;
  goal: number;
  progress: (stats: PlayerStats) => number;
}

const played = (stats: PlayerStats) => stats.online.played + stats.solo.played;
const bestScore = (stats: PlayerStats) => Math.max(stats.online.bestScore, stats.solo.bestScore);

export const BADGES: Badge[] = [
  { id: 'first-game', icon: '🐾', name: 'First Tracks', description: 'Finish a game.', goal: 1, progress: played },
  { id: 'games-10', icon: '🕯️', name: 'Coven Regular', description: 'Finish 10 games.', goal: 10, progress: played },
  { id: 'games-50', icon: '🌳', name: 'Forest Elder', description: 'Finish 50 games.', goal: 50, progress: played },
  { id: 'online-win', icon: '🏆', name: 'Top Hog', description: 'Win an online game.', goal: 1, progress: s => s.online.wins },
  { id: 'online-wins-10', icon: '⚔️', name: 'Tusk and Triumph', description: 'Win 10 online games.', goal: 10, progress: s => s.online.wins },
  { id: 'streak-3', icon: '🔥', name: 'Hog Wild', description: 'Win 3 online games in a row.', goal: 3, progress: s => s.bestWinStreak },
  { id: 'full-table', icon: '🍲', name: 'Full Cauldron', description: 'Finish an online game with 4 players.', goal: 1, progress: s => s.fullTables },
  { id: 'solo-win', icon: '🔮', name: 'Lone Wizard', description: 'Win a solo game.', goal: 1, progress: s => s.solo.wins },
  { id: 'solo-expert', icon: '🧠', name: 'Outfoxed the Expert', description: 'Win a solo game against an Expert AI player.', goal: 1, progress: s => s.soloWinsByDifficulty.expert ?? 0 },
  { id: 'score-100', icon: '✨', name: 'Bright Spark', description: 'Score 100 VP in one game.', goal: 100, progress: bestScore },
  { id: 'score-200', icon: '🌟', name: 'Arcane Glory', description: 'Score 200 VP in one game.', goal: 200, progress: bestScore },
  { id: 'spells-25', icon: '📜', name: 'Ink-Stained', description: 'Cast 25 spells.', goal: 25, progress: s => s.totals.spellsCast },
  { id: 'towers-50', icon: '🏰', name: 'Skyline', description: 'Build 50 towers.', goal: 50, progress: s => s.totals.towers },
  { id: 'wizards-50', icon: '🧙', name: 'Headmaster', description: 'Recruit 50 wizards.', goal: 50, progress: s => s.totals.wizards },
  { id: 'familiars-50', icon: '🦉', name: 'Creature Comforts', description: 'Summon 50 familiars.', goal: 50, progress: s => s.totals.familiars },
  { id: 'treasures-25', icon: '💎', name: 'Truffle Hunter', description: 'Bring 25 treasures out of the dungeon.', goal: 25, progress: s => s.totals.treasures },
  { id: 'tiles-20', icon: '🎖️', name: 'Overachiever', description: 'Claim 20 achievement tiles during games.', goal: 20, progress: s => s.totals.achievementTiles },
  { id: 'all-kingdoms', icon: '🗺️', name: 'Six Crowns', description: 'Finish a game as each of the 6 kingdoms.', goal: 6, progress: s => Object.keys(s.kingdoms).length },
];

export const earnedBadges = (stats: PlayerStats) => BADGES.filter(badge => badge.progress(stats) >= badge.goal);

// Online games are worth more, because other people have to show up for them.
const RENOWN = { onlineGame: 20, onlineWin: 20, soloGame: 10, soloWin: 5, badge: 25 };

export const renownOf = (stats: PlayerStats) =>
  stats.online.played * RENOWN.onlineGame +
  stats.online.wins * RENOWN.onlineWin +
  stats.solo.played * RENOWN.soloGame +
  stats.solo.wins * RENOWN.soloWin +
  earnedBadges(stats).length * RENOWN.badge;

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

interface Avatar extends Unlockable {
  icon: string;
}

export const AVATARS: Avatar[] = [
  { id: 'warthog', icon: '🐗' },
  { id: 'wizard', icon: '🧙' },
  { id: 'cat', icon: '🐈' },
  { id: 'frog', icon: '🐸' },
  { id: 'mushroom', icon: '🍄' },
  { id: 'moon', icon: '🌙' },
  { id: 'owl', icon: '🦉', unlockedBy: 'Hedge Witch' },
  { id: 'lizard', icon: '🦎', unlockedBy: 'Bristleback Mage' },
  { id: 'unicorn', icon: '🦄', unlockedBy: 'Tusked Sorcerer' },
  { id: 'dragon', icon: '🐉', unlockedBy: 'Archwarthog' },
  { id: 'crystal', icon: '🔮', unlockedBy: 'Lone Wizard' },
  { id: 'trophy', icon: '🏆', unlockedBy: 'Top Hog' },
  { id: 'gem', icon: '💎', unlockedBy: 'Truffle Hunter' },
  { id: 'crown', icon: '👑', unlockedBy: 'Six Crowns' },
];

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
export const shownAvatar = (avatarId: string, stats: PlayerStats) =>
  (AVATARS.find(avatar => avatar.id === avatarId && isUnlocked(avatar, stats)) ?? AVATARS[0]).icon;

export const shownTitle = (title: string, stats: PlayerStats) =>
  unlockedTitles(stats).includes(title) ? title : rankOf(stats).name;
