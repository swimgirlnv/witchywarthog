import { expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { listLegalActions } from './ai/aiPlayer';
import { REAGENTS, noReagents } from './cardLists/reagents';
import { allSpells } from './cardLists/spells';
import {
  applyPlayerAction, buildInitialGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState, turnIsDone, type GameState, type ResourceOptions,
} from './contexts/GameStateContext';
import { random, withSeed } from './random';
import { handSize, reagentTotal } from './rules';
import { promptFor } from './spellEffects';

// Plays games by chance and casts every spell on the way, to find what no other test thought of.

const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)];

const pickSome = (from: ResourceOptions, count: number) => {
  const units = REAGENTS.flatMap(reagent => Array.from({ length: from[reagent] }, () => reagent));
  const picked = noReagents();
  Array.from({ length: count }, () => units.splice(Math.floor(random() * units.length), 1)[0]).forEach(reagent => { picked[reagent] += 1; });
  return picked;
};

// A move that changes the state it was given would now throw.
const freeze = <T,>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) Object.values(Object.freeze(value)).forEach(freeze);
  return value;
};

// Firestore refuses undefined values and lists straight inside lists.
const findUnsaveable = (value: unknown, path = ''): string[] => {
  if (value === undefined || Number.isNaN(value)) return [path];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) =>
    (Array.isArray(value) && Array.isArray(item) ? [path] : findUnsaveable(item, `${path}.${key}`)));
};

const OFFERS = [['wizardsOnOffer', 'wizardDeck', 2], ['towersOnOffer', 'towerDeck', 1], ['familiarsOnOffer', 'familiarDeck', 2], ['spellsOnOffer', 'spellDeck', 4]] as const;

const expectSound = (state: GameState) => {
  expect(findUnsaveable(state)).toEqual([]);
  const ids = [
    ...OFFERS.flatMap(([offer, deck]) => [...state[offer], ...state[deck]]), ...state.dungeonDeck, ...state.resourceDeck, ...state.resourceDiscard,
    ...state.players.flatMap(player => [
      ...player.wizards, ...player.towers, ...player.familiars, ...player.spells, ...player.resourceCards,
      ...player.dungeonTreasures, ...player.dungeonDrawnThisExpedition, ...(player.undead ?? []),
    ]),
  ].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  OFFERS.forEach(([offer, deck, size]) => expect(state[offer].length === size || state[deck].length === 0).toBe(true));
  state.players.forEach(player => {
    expect(Object.values(player.resources).every(amount => Number.isInteger(amount) && amount >= 0)).toBe(true);
    expect(player.resourceCards.length >= handSize(player) || state.resourceDeck.length + state.resourceDiscard.length === 0).toBe(true);
  });
};

const played = new Set<string>();

const step = (state: GameState): GameState => {
  const player = state.players[state.currentPlayerIndex];
  const act = (action: string, payload: object = {}, id = player.id) => {
    const { nextState, result } = applyPlayerAction(state, id, action, payload);
    expect(result, `${action} ${JSON.stringify(payload)}`).toMatchObject({ ok: true });
    return nextState;
  };
  if (state.duel) {
    const bidder = state.players.find(({ id }) => id === state.duel!.bidderId)!;
    const bidAmount = state.duel.highestBid + 1;
    return random() < 0.4 && bidder.resources.mana >= bidAmount ? act('bidInDuel', { bidAmount }, bidder.id) : act('passDuel', {}, bidder.id);
  }
  if (state.pendingResearch) return act('keepResearchedSpell', { spellId: pick(state.spellsOnOffer).id });
  const prompt = state.prompts?.at(-1);
  if (prompt?.kind === 'dungeon') {
    return random() < 0.6 && state.dungeonDeck.length > 0 ? drawDungeonCardState(state, player.id).nextState : endDungeonExpeditionState(state, player.id);
  }
  if (prompt) {
    const view = promptFor(state)!;
    if (view.pick) {
      const { from, exactly = 2 * Math.floor(random() * (Math.floor(reagentTotal(from) / 2) + 1)) } = view.pick;
      return act('choose', { reagents: pickSome(from, exactly) });
    }
    // Every choice on offer has to work, not only the one that is taken.
    view.choices.forEach(({ id }) => act('choose', { choiceId: id }));
    const isNew = ({ card }: (typeof view.choices)[number]) => card?.kind === 'spell' && !played.has(card.card.effect);
    return act('choose', { choiceId: ((prompt.kind === 'cast' && view.choices.find(isNew)) || pick(view.choices)).id });
  }
  if (turnIsDone(state)) return endTurnState(state);
  const actions = listLegalActions(state);
  const kinds = [...new Set(actions.map(({ action }) => action))];
  const kind = random() < 0.35 && kinds.includes('researchSpell') ? 'researchSpell' : pick(kinds);
  const { action, payload } = pick(actions.filter(candidate => candidate.action === kind));
  return act(action, { ...payload });
};

it('leaves the game sound after every move, and casts every spell on the way', () => {
  withSeed('random games', () => {
    for (let game = 0; game < 16; game += 1) {
      const players = Array.from({ length: 2 + (game % 5) }, (_, seat) => ({ uid: `p${seat}`, name: `P${seat}` }));
      let state = freeze(buildInitialGameState(players));
      for (let moves = 0; !state.gameEnded; moves += 1) {
        expect(moves).toBeLessThan(4000);
        state = freeze(step(state));
        expectSound(state);
        state.players.forEach(({ spells }) => spells.filter(({ isCast }) => isCast).forEach(({ effect }) => played.add(effect)));
      }
    }
  });
  expect([...new Set(allSpells.map(({ effect }) => effect))].filter(effect => !played.has(effect))).toEqual([]);
}, 60000);
