import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { applyPlayerAction, buildInitialGameState, type GameState } from '../contexts/GameStateContext';
import { KINGDOMS } from '../components/JoinGame/kingdoms';
import { kingdomOf } from '../components/Kingdom/kingdom';
import { PORTRAITS } from '../components/Kingdom/portrait';
import { playAiStep } from './aiPlayer';
import { CHARACTERS, characterOf, inviteGuests } from './characters';
import { AI_DIFFICULTIES } from './difficulty';
import { bidRemark, lastWord, remarkOn } from './remarks';

const croak = CHARACTERS.find(({ id }) => id === 'croak')!;
const start = () => buildInitialGameState([
  { uid: 'me', name: 'The Azure Arcanum' }, { uid: 'ai', name: croak.name, aiDifficulty: 'medium' },
]);

describe('characters', () => {
  it('gives every kingdom two, and invites one of them', () => {
    expect(CHARACTERS.map(({ name }) => kingdomOf(name)?.id).sort()).toEqual(KINGDOMS.flatMap(({ id }) => [id, id]).sort());
    expect(inviteGuests().map(({ name }) => kingdomOf(name)?.id).sort()).toEqual(KINGDOMS.map(({ id }) => id).sort());
    const seen = new Set(Array.from({ length: 60 }, inviteGuests).flat().map(({ id }) => id));
    expect(seen.size).toBe(CHARACTERS.length);
  });

  it('all have a face and a line for everything', () => {
    CHARACTERS.forEach(({ id, lines }) => {
      expect(PORTRAITS[id]).toBeTruthy();
      expect(Object.keys(lines).sort()).toEqual(Object.keys(croak.lines).sort());
    });
  });

  it('belong to AI players only, by their own name or their kingdom\'s', () => {
    expect(characterOf({ name: croak.kingdom })).toBeUndefined();
    expect(characterOf({ name: croak.kingdom, aiDifficulty: 'expert' })).toBe(croak);
    expect(characterOf({ name: croak.name, aiDifficulty: 'expert' })).toBe(croak);
  });
});

describe('remarks', () => {
  it('gloats after winning a contested duel, and sulks after losing one', () => {
    const before = start();
    before.players.push(...buildInitialGameState([{ uid: 'other', name: 'The Ivory Spire' }]).players);
    const act = (state: GameState, id: string, action: string, payload = {}) => {
      const { nextState, result } = applyPlayerAction(state, id, action, payload);
      expect(result.ok).toBe(true);
      return nextState;
    };
    const opened = act(before, 'me', 'recruitWizard', { wizardId: before.wizardsOnOffer[0].id, bidAmount: 2 });
    expect(bidRemark(opened, opened.duel!)).toBeNull();
    const raised = act(opened, 'ai', 'bidInDuel', { bidAmount: 5 });
    expect(croak.lines.bid).toContain(bidRemark(raised, raised.duel!)?.line);
    const answered = act(raised, 'other', 'passDuel');

    const won = act(answered, 'me', 'passDuel');
    expect(croak.lines.duelWon).toContain(remarkOn(answered, won)?.line);
    const outbid = act(answered, 'me', 'bidInDuel', { bidAmount: 6 });
    const lost = act(outbid, 'ai', 'passDuel');
    expect(croak.lines.duelLost).toContain(remarkOn(outbid, lost)?.line);
  });

  it('has the last word from the best rival', () => {
    const state = { ...start(), gameEnded: true };
    state.players[0].resources.gold = 50;
    expect(croak.lines.loss).toContain(lastWord(state)?.line);
    state.players[1].resources.gold = 90;
    expect(croak.lines.victory).toContain(lastWord(state)?.line);
  });

  it('comes from the rivals now and then through a whole game, and is the same each time', () => {
    const guests = inviteGuests();
    let state: GameState = buildInitialGameState(guests.map(({ name }, index) => (
      { uid: `ai${index}`, name, aiDifficulty: AI_DIFFICULTIES[index % 4] })));
    let steps = 0;
    let remarks = 0;
    while (!state.gameEnded && steps < 6000) {
      const next = playAiStep(state);
      const remark = remarkOn(state, next);
      expect(remarkOn(state, next)).toEqual(remark);
      if (remark) remarks += 1;
      steps += 1;
      state = next;
    }
    expect(state.gameEnded).toBe(true);
    expect(remarks).toBeGreaterThan(guests.length);
    expect(remarks).toBeLessThan(steps * 0.7);
  });
});
