import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

// Card schools and costs are rolled when the card lists load, so the seed has to be in place before the imports.
const seeded = vi.hoisted(() => {
  const realRandom = Math.random;
  let seed = 1;
  const reseed = (value: number) => { seed = value; };
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { reseed, restore: () => { Math.random = realRandom; } };
});

import { REAGENTS } from '../cardLists/reagents';
import { allSpells } from '../cardLists/spells';
import { applyPlayerAction, buildInitialGameState, buildSoloGameState, type GameState } from '../contexts/GameStateContext';
import { wonOwnDuel } from '../duel';
import { calculateFinalScores } from '../scoring';
import { chooseAiAction, chooseAiBid, finishAction, listLegalActions, playAiStep } from './aiPlayer';
import { CHARACTERS } from './characters';
import { AI_DIFFICULTIES, type AiDifficulty } from './difficulty';

const aiGame = (levels: AiDifficulty[]) =>
  buildInitialGameState(levels.map((level, index) => ({ uid: `ai${index}`, name: level, aiDifficulty: level })));

const playToEnd = (start: GameState) => {
  let state = start;
  for (let step = 0; step < 6000 && !state.gameEnded; step += 1) {
    const next = playAiStep(state);
    expect(next).not.toBe(state);
    if (state.duel || next.duel) expect(next.currentPlayerIndex).toBe(state.currentPlayerIndex);
    next.players.forEach(player => {
      Object.values(player.resources).forEach(amount => expect(amount).toBeGreaterThanOrEqual(0));
    });
    state = next;
  }
  return state;
};

beforeEach(() => seeded.reseed(7));
afterAll(() => seeded.restore());

describe('solo game setup', () => {
  it('seats one human and the chosen AI players', () => {
    const opponents = AI_DIFFICULTIES.map(difficulty => ({ name: difficulty, difficulty }));
    const state = buildSoloGameState('Me', opponents);
    expect(state.players).toHaveLength(5);
    expect(state.players.filter(player => !player.aiDifficulty).map(player => player.name)).toEqual(['Me']);
    opponents.forEach(({ name, difficulty }) => {
      expect(state.players.find(player => player.name === name)?.aiDifficulty).toBe(difficulty);
    });
  });
});

describe('AI turns', () => {
  it.each([2, 3, 4, 5, 6])('finishes a game with %i players', count => {
    const levels = Array.from({ length: count }, (_, index) => AI_DIFFICULTIES[index % 4]);
    expect(playToEnd(aiGame(levels)).gameEnded).toBe(true);
  });

  it('leaves a human turn alone', () => {
    const state = buildInitialGameState([{ uid: 'me', name: 'Me' }, { uid: 'ai', name: 'AI', aiDifficulty: 'expert' }]);
    expect(playAiStep(state)).toBe(state);
  });

  it('can start a duel with the extra action of Haste, but not before that one is all that is left', () => {
    const state = aiGame(['expert', 'expert']);
    const duels = (changes: Partial<GameState>) => listLegalActions({ ...state, ...changes }).filter(({ action }) => action === 'recruitWizard').length;
    expect(duels({ hasActed: true, bonusActions: 1 })).toBe(2);
    expect(duels({ hasActed: false, bonusActions: 1 })).toBe(0);
    expect(duels({ hasActed: true, bonusActions: 2 })).toBe(0);
  });

  it('lists each rival once in the latest moves', () => {
    let state = aiGame(['medium', 'medium', 'medium']);
    while (state.turnNumber < 3 || state.currentPlayerIndex !== 1) state = playAiStep(state);
    expect(state.aiMoves?.map(move => move.playerId)).toEqual(['ai1', 'ai2', 'ai0']);
  });

  it.each(['advanced', 'expert'] as const)('does not let %s peek at the order of face-down cards', difficulty => {
    let state = aiGame([difficulty, difficulty]);
    for (let turn = 0; turn < 20; turn += 1) {
      // Only the end of the turn is left, so there is nothing to choose.
      if (wonOwnDuel(state)) state = playAiStep(state);
      const reversed = {
        ...state,
        resourceDeck: [...state.resourceDeck].reverse(),
        towerDeck: [...state.towerDeck].reverse(),
        wizardDeck: [...state.wizardDeck].reverse(),
        familiarDeck: [...state.familiarDeck].reverse(),
        spellDeck: [...state.spellDeck].reverse(),
        dungeonDeck: [...state.dungeonDeck].reverse(),
      };
      const choose = state.duel ? chooseAiBid : chooseAiAction;
      expect(choose(reversed, difficulty)).toEqual(choose(state, difficulty));
      state = playAiStep(state);
    }
  });
});

describe('AI casting', () => {
  // Both help on every later gather, so they are worth casting early in the game.
  const uncast = () => allSpells.filter(spell => ['bloom', 'manaGarden'].includes(spell.effect)).map(spell => ({ ...spell, isCast: false }));
  const ready = (difficulty: AiDifficulty) => {
    const state = aiGame([difficulty, difficulty]);
    const [player] = state.players;
    player.spells = uncast();
    player.spells.forEach(spell => REAGENTS.forEach(reagent => { player.resources[reagent] += spell.cost[reagent]; }));
    return state;
  };
  const castAfter = (state: GameState, action: string, payload: object) => {
    const acted = applyPlayerAction(state, 'ai0', action, payload);
    expect(acted.result.ok).toBe(true);
    const { state: done } = finishAction(acted.nextState, state.players[0].aiDifficulty!, Math.random);
    return done.players[0].spells.filter(spell => spell.isCast).length;
  };

  it.each(['advanced', 'expert'] as const)('has %s cast one spell after gathering', difficulty => {
    const state = ready(difficulty);
    expect(castAfter(state, 'gatherResources', { cardId: state.players[0].resourceCards[0].id })).toBe(1);
  });

  it.each(['advanced', 'expert'] as const)('has %s cast several spells with a familiar', difficulty => {
    // In about one shuffle in seven, keeping the second spell for later is the better move.
    seeded.reseed(1);
    const state = ready(difficulty);
    const payload = { familiarId: state.familiarsOnOffer[0].id, action: 'gatherResourcesAndCastSpells' };
    expect(castAfter(state, 'summonFamiliar', payload)).toBe(2);
  });

  it('can cast a spell as it researches it', () => {
    const state = ready('expert');
    const [spell] = state.players[0].spells;
    state.players[0].spells = [];
    state.spellsOnOffer = [spell];
    expect(listLegalActions(state)).toContainEqual({ action: 'researchSpell', payload: { spellId: spell.id, castNow: true } });
    expect(castAfter(state, 'researchSpell', { spellId: spell.id, castNow: true })).toBe(1);
  });
});

describe('AI bidding', () => {
  const duelAgainst = (difficulty: AiDifficulty, bidAmount: number, mana = 20) => {
    const state = buildInitialGameState([
      { uid: 'me', name: 'Me' }, { uid: 'ai', name: 'AI', aiDifficulty: difficulty }, { uid: 'ai2', name: 'AI 2', aiDifficulty: difficulty },
    ]);
    state.players[1].resources.mana = mana;
    return applyPlayerAction(state, 'me', 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount }).nextState;
  };

  it.each(AI_DIFFICULTIES)('has %s contest a cheap wizard and never bid more than its mana', difficulty => {
    let bids = 0;
    for (let round = 0; round < 40; round += 1) {
      const bid = chooseAiBid(duelAgainst(difficulty, 1, 8), difficulty);
      if (bid === null) continue;
      bids += 1;
      expect(bid).toBeGreaterThan(1);
      expect(bid).toBeLessThanOrEqual(8);
    }
    expect(bids).toBeGreaterThan(5);
  });

  it.each(AI_DIFFICULTIES)('has %s pass when the price is far too high', difficulty => {
    for (let round = 0; round < 20; round += 1) {
      expect(chooseAiBid(duelAgainst(difficulty, 19), difficulty)).toBeNull();
    }
  });

  it('waits for a human bidder and carries on once they pass', () => {
    let state = buildInitialGameState([{ uid: 'ai', name: 'AI', aiDifficulty: 'advanced' }, { uid: 'me', name: 'Me' }]);
    state = applyPlayerAction(state, 'ai', 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 3 }).nextState;
    expect(playAiStep(state)).toBe(state);
    state = applyPlayerAction(state, 'me', 'passDuel').nextState;
    state = playAiStep(state);
    expect(state.players[0].wizards).toHaveLength(1);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('takes a different action after losing the duel it started', () => {
    let state = buildInitialGameState([{ uid: 'ai', name: 'AI', aiDifficulty: 'expert' }, { uid: 'me', name: 'Me' }]);
    state = applyPlayerAction(state, 'ai', 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 3 }).nextState;
    state = applyPlayerAction(state, 'me', 'bidInDuel', { bidAmount: 4 }).nextState;
    expect(chooseAiAction(state, 'expert').action).not.toBe('recruitWizard');
    expect(playAiStep(state).currentPlayerIndex).toBe(1);
  });

  it.each(['advanced', 'expert'] as const)('does not let %s use the secret mana of its rivals', difficulty => {
    const state = duelAgainst(difficulty, 2);
    const richer = {
      ...state, players: state.players.map(player => (player.id === 'ai' ? player : { ...player, resources: { ...player.resources, mana: 90 } })),
    };
    expect(chooseAiBid(richer, difficulty)).toBe(chooseAiBid(state, difficulty));
  });
});

describe('difficulty levels', () => {
  it.each([['medium', 'beginner', 12], ['advanced', 'medium', 60], ['expert', 'advanced', 20]] as const)('%s beats %s most of the time', (stronger, weaker, games) => {
    let wins = 0;
    for (let game = 0; game < games; game += 1) {
      const levels = game % 2 === 0 ? [stronger, weaker] : [weaker, stronger];
      const winner = calculateFinalScores(playToEnd(aiGame(levels)))[0];
      if (winner.player.name === stronger) wins += 1;
    }
    expect(wins).toBeGreaterThan(games / 2);
  }, 90000);

  it('keeps expert ahead of advanced with four players', () => {
    let wins = 0;
    for (let game = 0; game < 10; game += 1) {
      const winner = calculateFinalScores(playToEnd(aiGame(['expert', 'advanced', 'expert', 'advanced'])))[0];
      if (winner.player.name === 'expert') wins += 1;
    }
    expect(wins).toBeGreaterThan(6);
  }, 90000);

  it.each([['medium', 'beginner'], ['advanced', 'medium'], ['expert', 'advanced']] as const)('%s still beats %s when they have characters', (stronger, weaker) => {
    let wins = 0;
    const games = 18;
    for (let game = 0; game < games; game += 1) {
      const strong = { uid: 'strong', name: CHARACTERS[game % CHARACTERS.length].name, aiDifficulty: stronger };
      const weak = { uid: 'weak', name: CHARACTERS[(game + 1 + Math.floor(game / CHARACTERS.length)) % CHARACTERS.length].name, aiDifficulty: weaker };
      const winner = calculateFinalScores(playToEnd(buildInitialGameState(game % 2 === 0 ? [strong, weak] : [weak, strong])))[0];
      if (winner.player.id === 'strong') wins += 1;
    }
    expect(wins).toBeGreaterThan(games / 2);
  }, 90000);
});
