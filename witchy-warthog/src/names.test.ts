import { expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn() }));

import { fullName } from './components/Kingdom/kingdom';
import { applyPlayerAction, buildInitialGameState, buildSoloGameState } from './contexts/GameStateContext';
import { callName } from './names';

const EMERALD = 'The Emerald Enclave';

it('names people and AI rivals with their kingdom', () => {
  const { players } = buildSoloGameState(EMERALD, [{ name: 'Mortimer Grimm', difficulty: 'medium' }], 'Bonk');
  expect(players.map(fullName).sort()).toEqual(['Bonk · The Emerald Enclave', 'Mortimer Grimm · The Ivory Spire']);
  expect(players.map(callName).sort()).toEqual(['Bonk', 'Mortimer Grimm']);
});

it('uses the kingdom alone for someone without a name', () => {
  const me = buildSoloGameState(EMERALD, []).players[0];
  expect('displayName' in me).toBe(false);
  expect([fullName(me), callName(me)]).toEqual([EMERALD, EMERALD]);
});

it('tells who won a duel by their own name', () => {
  const state = { ...buildSoloGameState(EMERALD, [], 'Bonk'), prompts: [] };
  const { result } = applyPlayerAction(state, state.players[0].id, 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 1 });
  expect(result.message).toContain('Bonk won ');
});

it('adds the kingdom in sentences when two players share a name', () => {
  const { players } = buildInitialGameState([
    { uid: 'a', name: EMERALD, displayName: 'Bonk' },
    { uid: 'b', name: 'The Ivory Spire', displayName: 'bonk' },
    { uid: 'c', name: 'The Azure Arcanum', displayName: 'Marigold' },
  ]);
  expect(players.map(callName)).toEqual(['Bonk · The Emerald Enclave', 'bonk · The Ivory Spire', 'Marigold']);
  expect(players.map(fullName)).toEqual(['Bonk · The Emerald Enclave', 'bonk · The Ivory Spire', 'Marigold · The Azure Arcanum']);
});
