import type { AiDifficulty } from '../ai/difficulty';
import { wonChapter } from '../campaign';
import type { GameState } from '../contexts/GameStateContext';
import { wonHoliday } from '../holidays';
import { calculateFinalScores } from '../scoring';
import { friendsIn, isTeamGame } from '../team';

export type GameMode = 'online' | 'solo';

export interface ModeStats {
  played: number;
  wins: number;
  bestScore: number;
  totalScore: number;
}

export interface CardTotals {
  spellsCast: number;
  towers: number;
  wizards: number;
  familiars: number;
  treasures: number;
  // Achievement tiles claimed during games. Badges are the lasting rewards, see rewards.ts.
  achievementTiles: number;
}

export interface PlayerStats {
  online: ModeStats;
  solo: ModeStats;
  totals: CardTotals;
  // Online games only.
  winStreak: number;
  bestWinStreak: number;
  fullTables: number;
  // Solo wins, keyed by the hardest AI player at the table.
  soloWinsByDifficulty: Partial<Record<AiDifficulty, number>>;
  // Finished games, keyed by kingdom name.
  kingdoms: Record<string, number>;
  // Chapters of the story that were won, by their id in campaign.ts. Missing until the first one.
  campaign?: Record<string, number>;
  // Holiday challenges that were won, by their id in holidays.ts. Missing until the first one.
  holidays?: Record<string, number>;
  // Team games won against Queen Glitterhoof, by her mood. Missing until the first one.
  queens?: Record<string, number>;
  // Daily challenges that were won. Missing until the first one.
  dailyWins?: number;
  // What each familiar has learned from the games it was along for, see growth.ts. Missing until the first one.
  familiarXp?: Record<string, number>;
}

export interface GameResult {
  mode: GameMode;
  roomCode: string | null;
  startedAt: number;
  kingdom: string;
  score: number;
  rank: number;
  playerCount: number;
  hardestAi: AiDifficulty | null;
  totals: CardTotals;
  // The mood of Queen Glitterhoof in a team game, won or lost.
  queen?: string;
  // The chapter of the story that this game won.
  chapter?: string;
  // The holiday whose challenge this game won.
  holiday?: string;
  // Set when it was a daily challenge.
  isDaily?: true;
}

const FULL_ONLINE_TABLE = 4;
const DIFFICULTY_ORDER: AiDifficulty[] = ['beginner', 'medium', 'advanced', 'expert'];

const emptyMode = (): ModeStats => ({ played: 0, wins: 0, bestScore: 0, totalScore: 0 });

export const emptyStats = (): PlayerStats => ({
  online: emptyMode(),
  solo: emptyMode(),
  totals: { spellsCast: 0, towers: 0, wizards: 0, familiars: 0, treasures: 0, achievementTiles: 0 },
  winStreak: 0,
  bestWinStreak: 0,
  fullTables: 0,
  soloWinsByDifficulty: {},
  kingdoms: {},
});

// Null when the game should not count: it isn't over, it was ended early, the viewer isn't in it, or nobody played against them.
export const resultForPlayer = (state: GameState, playerId: string | null, roomCode: string | null): GameResult | null => {
  if (!state.gameEnded || state.endedEarly || state.isFirstGame || state.players.length < 2) return null;
  const entry = calculateFinalScores(state).find(({ player }) => player.id === playerId);
  if (!entry || entry.player.aiDifficulty) return null;

  const { player, score, rank } = entry;
  const aiLevels = state.players.flatMap(other => (other.aiDifficulty ? [other.aiDifficulty] : []));
  const mode: GameMode = aiLevels.length > 0 && !isTeamGame(state) ? 'solo' : 'online';
  if (mode === 'online' && !roomCode) return null;
  // Solo games saved before start times existed can't be told apart, so counting one could count it twice.
  if (mode === 'solo' && !state.startedAt) return null;

  const chapter = wonChapter(state, playerId);
  const holiday = wonHoliday(state, playerId);
  return {
    mode,
    // Firestore rejects undefined values.
    ...(chapter ? { chapter: chapter.id } : {}),
    ...(holiday ? { holiday: holiday.id } : {}),
    ...(state.queen ? { queen: state.queen } : {}),
    ...(state.daily ? { isDaily: true as const } : {}),
    roomCode: mode === 'online' ? roomCode : null,
    startedAt: state.startedAt ?? 0,
    kingdom: player.name,
    score: score.total,
    rank,
    // The Queen isn't one of them.
    playerCount: friendsIn(state).length,
    // Winning with the help of an expert doesn't count as beating one.
    hardestAi: state.isLearning || mode === 'online' ? null : [...DIFFICULTY_ORDER].reverse().find(level => aiLevels.includes(level)) ?? null,
    totals: {
      spellsCast: player.spells.filter(spell => spell.isCast).length,
      towers: player.towers.length,
      wizards: player.wizards.length,
      familiars: player.familiars.length,
      treasures: player.dungeonTreasures.length,
      achievementTiles: player.achievements?.length ?? 0,
    },
  };
};

// The same game always gets the same id, so reopening the game over screen can't count it twice.
// firestore.rules builds the online id the same way.
export const gameIdFor = (result: GameResult) => `${result.roomCode ?? 'solo'}-${result.startedAt}`;

export const applyResult = (stats: PlayerStats, result: GameResult): PlayerStats => {
  const won = result.rank === 1;
  const mode = stats[result.mode];
  const winStreak = result.mode === 'solo' ? stats.winStreak : won ? stats.winStreak + 1 : 0;
  const totals = { ...stats.totals };
  (Object.keys(totals) as (keyof CardTotals)[]).forEach(key => { totals[key] += result.totals[key]; });

  return {
    ...stats,
    [result.mode]: {
      played: mode.played + 1,
      wins: mode.wins + (won ? 1 : 0),
      bestScore: Math.max(mode.bestScore, result.score),
      totalScore: mode.totalScore + result.score,
    },
    totals,
    winStreak,
    bestWinStreak: Math.max(stats.bestWinStreak, winStreak),
    fullTables: stats.fullTables + (result.mode === 'online' && result.playerCount === FULL_ONLINE_TABLE ? 1 : 0),
    soloWinsByDifficulty: won && result.hardestAi
      ? { ...stats.soloWinsByDifficulty, [result.hardestAi]: (stats.soloWinsByDifficulty[result.hardestAi] ?? 0) + 1 }
      : stats.soloWinsByDifficulty,
    kingdoms: { ...stats.kingdoms, [result.kingdom]: (stats.kingdoms[result.kingdom] ?? 0) + 1 },
    ...(won && result.isDaily ? { dailyWins: (stats.dailyWins ?? 0) + 1 } : {}),
    ...(result.chapter ? { campaign: { ...stats.campaign, [result.chapter]: (stats.campaign?.[result.chapter] ?? 0) + 1 } } : {}),
    ...(won && result.queen ? { queens: { ...stats.queens, [result.queen]: (stats.queens?.[result.queen] ?? 0) + 1 } } : {}),
    ...(result.holiday ? { holidays: { ...stats.holidays, [result.holiday]: (stats.holidays?.[result.holiday] ?? 0) + 1 } } : {}),
  };
};
