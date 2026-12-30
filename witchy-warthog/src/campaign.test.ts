import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { characterById } from './ai/characters';
import { playAiStep } from './ai/aiPlayer';
import { CHAPTERS, LAST_CHAPTER, chapterOptions, isOpen, nextChapter, wonChapter, type Chapter } from './campaign';
import { buildSoloGameState, type GameState } from './contexts/GameStateContext';
import { houseRule } from './houseRules';
import { BADGES, earnedBadges } from './profile/rewards';
import { applyResult, emptyStats, resultForPlayer } from './profile/stats';

const start = (chapter: Chapter) => buildSoloGameState(
  'Me', chapter.rivals.map(({ id, difficulty }) => ({ name: characterById(id).name, difficulty })), undefined, chapterOptions(chapter),
);
const me = (state: GameState) => state.players.find(player => !player.aiDifficulty)!;
const finish = (chapter: Chapter, myGold: number, rivalGold: number): GameState => {
  const state = start(chapter);
  state.players.forEach(player => { player.resources.gold = player.aiDifficulty ? rivalGold : myGold; });
  return { ...state, gameEnded: true };
};

describe('the story', () => {
  it('has every rival once, and never two from the same kingdom in one chapter', () => {
    const ids = CHAPTERS.flatMap(({ rivals }) => rivals.map(({ id }) => id));
    expect(ids).toHaveLength(13);
    expect(new Set(ids).size).toBe(13);
    CHAPTERS.forEach(({ rivals, rules }) => {
      expect(new Set(rivals.map(({ id }) => characterById(id).kingdom)).size).toBe(rivals.length);
      rules.forEach(rule => expect(houseRule(rule)).toBeDefined());
    });
  });

  it('opens one chapter at a time', () => {
    const won = CHAPTERS.slice(0, 2).map(({ id }) => id);
    expect(CHAPTERS.map(chapter => isOpen(chapter, won)).filter(Boolean)).toHaveLength(3);
    expect(nextChapter(won)).toBe(CHAPTERS[2]);
    expect(nextChapter(CHAPTERS.map(({ id }) => id))).toBe(LAST_CHAPTER);
  });

  it.each(CHAPTERS.map(chapter => [chapter.id, chapter] as const))('can be played to the end: %s', (id, chapter) => {
    let state = start(chapter);
    expect(state).toMatchObject({ campaign: id, roundLimit: chapter.rounds, houseRules: chapter.rules });
    for (let step = 0; step < 3000 && !state.gameEnded; step += 1) state = playAiStep(state, Math.random, 'medium');
    expect(state.gameEnded).toBe(true);
    expect(state.turnNumber).toBeLessThanOrEqual(chapter.rounds + 1);
    // Firestore and the saved game can't hold undefined values.
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it('gives extras to the right side', () => {
    const { headStart } = CHAPTERS.find(({ id }) => id === 'cookies')!;
    const cookies = start(CHAPTERS.find(({ id }) => id === 'cookies')!);
    cookies.players.forEach(({ aiDifficulty, resources }) => expect(resources.gold).toBe(aiDifficulty ? headStart!.gold : 0));
    const last = start(LAST_CHAPTER);
    expect(me(last).resources.mana).toBe(20 + LAST_CHAPTER.gift!);
    expect(last.players.find(({ aiDifficulty }) => aiDifficulty)!.resources.mana).toBe(20);
  });

  it('counts only chapters that were won', () => {
    const [chapter] = CHAPTERS;
    const won = finish(chapter, 50, 0);
    expect(wonChapter(won, me(won).id)).toBe(chapter);
    const lost = finish(chapter, 0, 50);
    expect(wonChapter(lost, me(lost).id)).toBeUndefined();
    expect(wonChapter({ ...won, endedEarly: true }, me(won).id)).toBeUndefined();
    expect(wonChapter({ ...won, campaign: undefined }, me(won).id)).toBeUndefined();
    expect(resultForPlayer(lost, me(lost).id, null)).not.toHaveProperty('chapter');
  });

  it('earns the badge once every chapter is won, and not by winning one again', () => {
    const badge = BADGES.find(({ id }) => id === 'campaign')!;
    const play = (chapters: Chapter[]) => chapters.reduce((stats, chapter) => {
      const state = finish(chapter, 50, 0);
      return applyResult(stats, resultForPlayer(state, me(state).id, null)!);
    }, emptyStats());
    expect(badge.goal).toBe(CHAPTERS.length);
    expect(badge.progress(play([CHAPTERS[0], CHAPTERS[0]]))).toBe(1);
    expect(earnedBadges(play(CHAPTERS))).toContain(badge);
  });
});
