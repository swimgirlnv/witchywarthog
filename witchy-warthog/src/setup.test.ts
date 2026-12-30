import { describe, expect, it, vi } from 'vitest';
vi.mock('./services/gameRooms', () => ({ subscribeToRoom: () => () => {} }));
import { chooseStart, playAiStep } from './ai/aiPlayer';
import { noReagents, REAGENTS } from './cardLists/reagents';
import { allSpells, isStarred } from './cardLists/spells';
import { applyPlayerAction, buildInitialGameState, buildSoloGameState, type GameState } from './contexts/GameStateContext';
import { makePlan, checkPlan } from './plan';
import { noticeProgress } from './progress';
import { withSeed } from './random';
import { reagentTotal } from './rules';
import { askForStart, isPickingStart } from './spellEffects';

const people = (...ids: string[]) => askForStart(buildInitialGameState(ids.map(uid => ({ uid, name: uid }))));
const pick = (state: GameState, id: string, reagents: object) =>
  applyPlayerAction(state, id, 'choose', { reagents: { ...noReagents(), ...reagents } });

describe('starting reagents (page 6)', () => {
  it('lets everyone pick 2 different ones, then the first player begins', () => {
    const start = people('a', 'b');
    expect(pick(start, 'b', { horn: 1, mandrake: 1 }).result.ok).toBe(false);
    expect(pick(start, 'a', { horn: 2 }).result.ok).toBe(false);
    expect(pick(start, 'a', { horn: 1 }).result.ok).toBe(false);
    const [card] = start.players[0].resourceCards;
    expect(applyPlayerAction(start, 'a', 'gatherResources', { cardId: card.id }).result.ok).toBe(false);

    const second = pick(start, 'a', { horn: 1, mandrake: 1 }).nextState;
    expect(second.currentPlayerIndex).toBe(1);
    const ready = pick(second, 'b', { horn: 1, sulphur: 1 }).nextState;
    expect(ready.players.map(player => reagentTotal(player.resources))).toEqual([2, 2]);
    expect(ready).toMatchObject({ currentPlayerIndex: 0, turnNumber: 1, prompts: [], hasActed: false });
    expect(applyPlayerAction(ready, 'a', 'gatherResources', { cardId: card.id }).result.ok).toBe(true);
  });

  it('asks people before AI players, who then pick in one go', () => {
    for (let game = 0; game < 10; game += 1) {
      const start = buildSoloGameState('Me', [{ name: 'X', difficulty: 'beginner' }, { name: 'Y', difficulty: 'expert' }]);
      const me = start.players[start.currentPlayerIndex];
      expect(me.aiDifficulty).toBeUndefined();
      const waiting = pick(start, me.id, { horn: 1, foxglove: 1 }).nextState;
      expect(isPickingStart(waiting)).toBe(true);
      const ready = playAiStep(waiting);
      expect(ready).toMatchObject({ currentPlayerIndex: 0, turnNumber: 1, prompts: [] });
      ready.players.forEach(player => {
        expect(reagentTotal(player.resources)).toBe(2);
        expect(REAGENTS.every(reagent => player.resources[reagent] <= 1)).toBe(true);
      });
    }
  });

  it('gives good AI players a pair that helps with a spell on offer', () => {
    const spell = allSpells.find(({ effect }) => effect === 'summonHelper')!;
    // The same 20 deals every time. In a few, such as 15 and 16, the hand makes another pair worth slightly more.
    const helpful = Array.from({ length: 20 }, (_, deal) => {
      const state = withSeed(`setup-${deal}`, () => askForStart(buildInitialGameState([{ uid: 'ai', name: 'AI', aiDifficulty: 'expert' }, { uid: 'b', name: 'B' }])));
      const picked = chooseStart({ ...state, currentPlayerIndex: 0, spellsOnOffer: [spell] }, 'expert', () => 0.5);
      return REAGENTS.some(reagent => picked[reagent] > 0 && spell.cost[reagent] > 0);
    }).filter(Boolean);
    expect(helpful.length).toBeGreaterThanOrEqual(17);
  });

  it('announces the first turn once, and every turn after it', () => {
    const start = people('a', 'b', 'c');
    let { seen } = noticeProgress(null, 'game', start);
    const look = (state: GameState) => {
      const noticed = noticeProgress(seen, 'game', state);
      seen = noticed.seen;
      return noticed.progress?.turn;
    };
    const second = pick(start, 'a', { horn: 1, mandrake: 1 }).nextState;
    expect(look(second)).toBeUndefined();
    const third = pick(second, 'b', { horn: 1, mandrake: 1 }).nextState;
    expect(look(third)).toBeUndefined();
    const ready = pick(third, 'c', { horn: 1, mandrake: 1 }).nextState;
    expect(look(ready)).toMatchObject({ toId: 'a', recap: [] });
    expect(look({ ...ready, currentPlayerIndex: 1 })).toMatchObject({ fromId: 'a', toId: 'b' });
  });
});

describe('converting any mix (page 11)', () => {
  const withReagents = () => {
    const state = buildInitialGameState([{ uid: 'a', name: 'A' }, { uid: 'b', name: 'B' }]);
    Object.assign(state.players[0].resources, { horn: 2, mandrake: 1, sulphur: 1 });
    state.resources.horn = 5;
    return state;
  };
  const mix = (horn: number, mandrake: number) => ({ mix: { ...noReagents(), horn, mandrake } });

  it('pays 1 mana each and leaves the values alone', () => {
    const state = withReagents();
    const { nextState, result } = applyPlayerAction(state, 'a', 'convertResourcesToMana', mix(2, 1));
    expect(result).toEqual({ ok: true, message: 'Converted 1 Mandrake, 2 Horn into 3 mana.' });
    expect(nextState.players[0].resources).toMatchObject({ mana: 23, horn: 0, mandrake: 0, sulphur: 1 });
    expect(nextState.resources).toEqual(state.resources);
    expect(nextState.hasActed).toBe(true);
  });

  it('refuses what the player doesn\'t have, and nothing at all', () => {
    [mix(3, 0), mix(0, 0), mix(-1, 1), mix(0.5, 0)].forEach(payload =>
      expect(applyPlayerAction(withReagents(), 'a', 'convertResourcesToMana', payload).result.ok).toBe(false));
  });

  it('can be planned ahead', () => {
    const state = withReagents();
    expect(checkPlan(state, 'a', makePlan(state, 'a', 'convertResourcesToMana', mix(2, 1)))).toEqual({
      text: 'Convert 1 Mandrake, 2 Horn into 3 mana',
    });
  });
});

describe('friendly game (page 15)', () => {
  it('leaves out the 19 spells with a star', () => {
    const { spellDeck, spellsOnOffer, friendly } = buildInitialGameState([{ uid: 'a', name: 'A' }], { friendly: true });
    const spells = [...spellDeck, ...spellsOnOffer];
    expect(friendly).toBe(true);
    expect(spells).toHaveLength(46);
    expect(spells.some(isStarred)).toBe(false);
    expect([...new Set(allSpells.filter(isStarred).map(({ name }) => name))].sort()).toEqual([
      'Charm', 'Demonic Possession', 'Disintegrate', 'Earthquake', 'Energy Pulse', 'Flame Bolt', 'Invisibility Potion',
      'Mana Drain', 'Obscure', 'Secret Society', 'Spell Shield', 'Swapo',
    ]);
  });

  it('plays with every spell otherwise', () => {
    const { spellDeck, spellsOnOffer, friendly } = buildInitialGameState([{ uid: 'a', name: 'A' }]);
    expect(friendly).toBeUndefined();
    expect(spellDeck.length + spellsOnOffer.length).toBe(65);
  });
});
