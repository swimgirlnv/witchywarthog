import { expect, it, vi } from 'vitest';

vi.mock('../firebaseConfig', () => ({ auth: {}, db: {} }));

const { buildDailyGameState, buildSoloGameState, SOLO_PLAYER_ID } = await import('../contexts/GameStateContext');
const { asShared, dailyDayOf, soloCode } = await import('./soloShare');

it('shows a solo player to friends under their account', () => {
  const state = buildSoloGameState('The Emerald Enclave', [{ name: 'Pip', difficulty: 'medium' }], 'Ann');
  const shared = asShared({ ...state, lastDuel: undefined }, 'abc');
  expect(shared.players.map(({ id }) => id).sort()).toEqual(['abc', 'ai-1']);
  expect(JSON.stringify(shared)).not.toContain(`"${SOLO_PLAYER_ID}"`);
  expect('lastDuel' in shared).toBe(false);
  expect(state.players.some(({ id }) => id === SOLO_PLAYER_ID)).toBe(true);
});

it('tells a daily challenge from other games by its code', () => {
  const solo = buildSoloGameState('The Emerald Enclave', [{ name: 'Pip', difficulty: 'medium' }]);
  expect(dailyDayOf(soloCode(solo, 'abc'))).toBeNull();
  expect(dailyDayOf(soloCode(buildDailyGameState('2026-12-30', 'abc'), 'abc'))).toBe('2026-12-30');
  expect(dailyDayOf('QX81ZP')).toBeNull();
});
