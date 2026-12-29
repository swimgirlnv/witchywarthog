import { describe, expect, it, vi } from 'vitest';
import { allSpells } from './cardLists/spells';
import { noReagents } from './cardLists/reagents';
import { applyPlayerAction, buildInitialGameState, endTurnState, turnIsDone, type GameState } from './contexts/GameStateContext';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

const newGame = () => {
  const state = buildInitialGameState(['p1', 'p2', 'p3'].map(uid => ({ uid, name: uid })));
  state.achievementsOnOffer = [];
  state.players.forEach(player => { player.resources = { ...player.resources, ...noReagents(), mana: 20, horn: 2 }; });
  return state;
};
const spell = (effect: string) => allSpells.find(card => card.effect === effect)!;
const act = (state: GameState, action: string, payload: object = {}, id = 'p1') => applyPlayerAction(state, id, action, payload);
const convert = (state: GameState, quantity = 1) => act(state, 'convertResourcesToMana', { resource: 'horn', quantity });
const gather = (state: GameState) => act(state, 'gatherResources', { cardId: state.players[0].resourceCards[0].id });

describe('the end of a turn', () => {
  it('comes after one action, and a second one is refused, also after a reload', () => {
    const state = newGame();
    expect(turnIsDone(state)).toBe(false);
    const acted = convert(state).nextState;
    expect(turnIsDone(acted)).toBe(true);
    const reloaded: GameState = JSON.parse(JSON.stringify(acted));
    expect(convert(reloaded).result.ok).toBe(false);
    expect(act(reloaded, 'recruitWizard', { wizardId: reloaded.wizardsOnOffer[0].id, bidAmount: 1 }).result.ok).toBe(false);
    const next = endTurnState(acted);
    expect(next.currentPlayerIndex).toBe(1);
    expect(turnIsDone(next)).toBe(false);
  });

  it('is not reached by an action that was refused', () => {
    const refused = convert(newGame(), 9);
    expect(refused.result.ok).toBe(false);
    expect(turnIsDone(refused.nextState)).toBe(false);
  });

  it('waits for the spell that may be cast after gathering', () => {
    const state = newGame();
    state.players[0].spells = [{ ...spell('bloom'), isCast: false, cost: { ...noReagents(), horn: 1 } }];
    const gathered = gather(state).nextState;
    expect(turnIsDone(gathered)).toBe(false);
    expect(turnIsDone(act(gathered, 'choose', { choiceId: 'skip' }).nextState)).toBe(true);
  });

  it('waits for the extra action of Haste', () => {
    const haste = { ...spell('haste'), cost: noReagents() };
    const hasted = act({ ...newGame(), spellsOnOffer: [haste] }, 'researchSpell', { spellId: haste.id, castNow: true }).nextState;
    expect(hasted.bonusActions).toBe(1);
    expect(turnIsDone(hasted)).toBe(false);
    expect(turnIsDone(convert(hasted).nextState)).toBe(true);
  });

  it('comes after winning your own duel, but not after losing it', () => {
    const state = newGame();
    const duel = act(state, 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 3 }).nextState;
    expect(turnIsDone(duel)).toBe(false);
    const won = act(act(duel, 'passDuel', {}, 'p2').nextState, 'passDuel', {}, 'p3').nextState;
    expect(turnIsDone(won)).toBe(true);
    let lost = act(duel, 'bidInDuel', { bidAmount: 4 }, 'p2').nextState;
    lost = act(act(lost, 'passDuel', {}, 'p3').nextState, 'passDuel').nextState;
    expect(turnIsDone(lost)).toBe(false);
    expect(turnIsDone(convert(lost).nextState)).toBe(true);
  });
});
