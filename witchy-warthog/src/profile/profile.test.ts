import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { buildInitialGameState, buildSoloGameState, endEarly, type GameState } from '../contexts/GameStateContext';
import { readdirSync } from 'node:fs';
import { FORMER_AVATARS, BADGES, earnedBadges, rankOf, renownOf, shownAvatar, shownTitle, unlockedTitles, AVATARS } from './rewards';
import { applyResult, emptyStats, gameIdFor, resultForPlayer, type GameResult } from './stats';

const finished = (state: GameState, golds: number[]): GameState => ({
  ...state,
  gameEnded: true,
  startedAt: 5,
  achievementsOnOffer: [],
  players: state.players.map((player, index) => ({ ...player, resources: { ...player.resources, gold: golds[index] } })),
});

const online = (golds: number[]) =>
  finished(buildInitialGameState(golds.map((_, index) => ({ uid: `p${index}`, name: `Kingdom ${index}` }))), golds);

const result = (extra: Partial<GameResult> = {}): GameResult => ({
  mode: 'online', roomCode: 'ROOM01', startedAt: 5, kingdom: 'A', score: 50, rank: 1, playerCount: 2, hardestAi: null,
  totals: { spellsCast: 1, towers: 2, wizards: 3, familiars: 4, treasures: 5, achievementTiles: 6 },
  ...extra,
});

describe('resultForPlayer', () => {
  it('reports the score, rank and kingdom of an online game', () => {
    const state = online([10, 30]);
    expect(resultForPlayer(state, 'p0', 'ROOM01')).toMatchObject({
      mode: 'online', roomCode: 'ROOM01', kingdom: 'Kingdom 0', score: 10, rank: 2, playerCount: 2, hardestAi: null,
    });
    expect(gameIdFor(resultForPlayer(state, 'p0', 'ROOM01')!)).toBe('ROOM01-5');
  });

  it('ignores unfinished games, one-player games, local games and onlookers', () => {
    expect(resultForPlayer({ ...online([1, 2]), gameEnded: false }, 'p0', 'ROOM01')).toBeNull();
    expect(resultForPlayer(online([1]), 'p0', 'ROOM01')).toBeNull();
    expect(resultForPlayer(online([1, 2]), 'p0', null)).toBeNull();
    expect(resultForPlayer(online([1, 2]), 'stranger', 'ROOM01')).toBeNull();
  });

  it('does not count a game that was ended early', () => {
    const stopped = endEarly({ ...online([1, 2]), gameEnded: false, isPaused: true });
    expect(stopped).toMatchObject({ gameEnded: true, endedEarly: true, isPaused: false });
    expect(resultForPlayer(stopped, 'p0', 'ROOM01')).toBeNull();
  });

  it('counts solo games separately and remembers the hardest AI player', () => {
    const solo = finished(buildSoloGameState('Me', [
      { name: 'B', difficulty: 'expert' }, { name: 'C', difficulty: 'beginner' },
    ]), [1, 1, 1]);
    const human = solo.players.find(player => !player.aiDifficulty)!;
    expect(resultForPlayer(solo, human.id, null)).toMatchObject({ mode: 'solo', roomCode: null, hardestAi: 'expert' });
    expect(resultForPlayer(solo, 'ai-1', null)).toBeNull();
    expect(resultForPlayer({ ...solo, startedAt: undefined }, human.id, null)).toBeNull();
  });
});

describe('applyResult', () => {
  it('adds up online games and tracks the win streak', () => {
    const stats = [1, 1, 2, 1].reduce((total, rank) => applyResult(total, result({ rank })), emptyStats());
    expect(stats.online).toEqual({ played: 4, wins: 3, bestScore: 50, totalScore: 200 });
    expect(stats).toMatchObject({ winStreak: 1, bestWinStreak: 2, kingdoms: { A: 4 } });
    expect(stats.totals.towers).toBe(8);
    expect(stats.solo.played).toBe(0);
  });

  it('keeps solo games away from online totals and streaks', () => {
    const before = applyResult(emptyStats(), result());
    const after = applyResult(before, result({ mode: 'solo', hardestAi: 'expert' }));
    expect(after.online).toEqual(before.online);
    expect(after).toMatchObject({ winStreak: 1, soloWinsByDifficulty: { expert: 1 }, solo: { played: 1, wins: 1 } });
  });
});

describe('rewards', () => {
  it('awards badges, Renown and ranks from stats', () => {
    expect(earnedBadges(emptyStats())).toEqual([]);
    expect(rankOf(emptyStats())).toMatchObject({ name: 'Piglet Apprentice', renown: 0 });
    const stats = applyResult(emptyStats(), result());
    expect(earnedBadges(stats).map(badge => badge.id)).toEqual(['first-game', 'online-win']);
    expect(renownOf(stats)).toBe(20 + 20 + 2 * 25);
  });

  it('never shows an avatar or title that is not unlocked', () => {
    expect(shownAvatar('reaper', emptyStats()).id).toBe('warthog');
    expect(shownTitle('Top Hog', emptyStats())).toBe('Piglet Apprentice');
    expect(shownTitle('Top Hog', applyResult(emptyStats(), result()))).toBe('Top Hog');
  });

  it('turns the emoji of older profiles into a card', () => {
    expect(shownAvatar('cat', emptyStats()).id).toBe('tiger-telekinetic');
    expect(shownAvatar('dragon', emptyStats()).id).toBe('warthog');
    Object.values(FORMER_AVATARS).forEach(id => expect(AVATARS.map(avatar => avatar.id)).toContain(id));
  });

  it('has a picture for every avatar', () => {
    const pictures = readdirSync(new URL('../assets/avatars', import.meta.url)).map(file => file.replace('.webp', ''));
    expect(pictures.sort()).toEqual(AVATARS.map(avatar => avatar.id).sort());
  });

  it('can unlock every avatar', () => {
    const names = [...BADGES.map(badge => badge.name), 'Piglet Apprentice', 'Hedge Witch', 'Bristleback Mage', 'Tusked Sorcerer', 'Archwarthog'];
    AVATARS.forEach(avatar => { if (avatar.unlockedBy) expect(names).toContain(avatar.unlockedBy); });
    expect(unlockedTitles(emptyStats())).toEqual(['Piglet Apprentice']);
  });
});
