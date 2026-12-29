import {
  applyPlayerAction,
  drawDungeonCardState,
  endDungeonExpeditionState,
  endTurnState,
  isDeckDepleted,
  type DungeonCard,
  type GameState,
  type Player,
  type ResourceOptions,
} from '../contexts/GameStateContext';
import { REAGENTS } from '../cardLists/reagents';
import { scorePlayer } from '../scoring';
import type { AiDifficulty } from './difficulty';

const FAMILIAR_ACTIONS = ['scoreSchool', 'gatherResourcesAndCastSpells', 'newResearch', 'enterDungeon'] as const;

// How many of a turn's best moves the look-ahead follows up on.
const SEARCH_WIDTH = 8;
// Rough worth, in VP, of the spell that New Research will turn up.
const UNKNOWN_SPELL_VP = 1.5;

type Random = () => number;

interface Profile {
  // Chance of making a random move instead of a considered one.
  slipChance: number;
  // How many of its own turns it plans for, including this one.
  turnsAhead: number;
}

const PROFILES: Record<AiDifficulty, Profile> = {
  beginner: { slipChance: 1, turnsAhead: 1 },
  medium: { slipChance: 0.4, turnsAhead: 1 },
  advanced: { slipChance: 0, turnsAhead: 1 },
  expert: { slipChance: 0, turnsAhead: 3 },
};

export interface AiAction {
  action: string;
  payload: Record<string, unknown>;
}

const pickRandom = <T,>(items: T[], random: Random): T => items[Math.floor(random() * items.length)];

const activePlayer = (state: GameState) => state.players[state.currentPlayerIndex];

const canAfford = (player: Player, cost: ResourceOptions) =>
  REAGENTS.every(reagent => player.resources[reagent] >= cost[reagent]);

// The AI plans with this copy, so it never sees face-down cards that the human can't see either.
const hideDecks = (state: GameState): GameState => ({
  ...state, resourceDeck: [], resourceDiscard: [], towerDeck: [], wizardDeck: [], familiarDeck: [], spellDeck: [], dungeonDeck: [],
});

// How many more turns each player is likely to get. Only uses deck sizes, which everyone can see.
const estimateTurnsLeft = (state: GameState) => {
  // The game ends with this round.
  if (isDeckDepleted(state)) return 1;
  const smallestPile = Math.min(
    state.wizardDeck.length + state.wizardsOnOffer.length,
    state.towerDeck.length + state.towersOnOffer.length,
    state.spellDeck.length + state.spellsOnOffer.length,
    state.familiarDeck.length + state.familiarsOnOffer.length,
  );
  // Roughly two of every five turns take a card from the pile that runs out first.
  return Math.max(1, Math.round(smallestPile / (state.players.length * 0.4)));
};

// Average gold from an expedition that stops at the right time.
const expectedDungeonGold = (dungeonDeck: DungeonCard[]) => {
  const treasures = dungeonDeck.filter(card => card.type === 'treasure');
  if (treasures.length === 0) return 0;
  const average = treasures.reduce((sum, card) => sum + (card.value ?? 0), 0) / treasures.length;

  const explore = (found: number, monsters: number, hits: number): number => {
    const treasuresLeft = treasures.length - found;
    const cardsLeft = treasuresLeft + monsters;
    const goldNow = found * average;
    if (cardsLeft === 0) return goldNow;
    const treasureChance = treasuresLeft / cardsLeft;
    const nextTreasure = treasuresLeft > 0 ? treasureChance * explore(found + 1, monsters, hits) : 0;
    const nextMonster = hits === 0 && monsters > 0 ? (1 - treasureChance) * explore(found, monsters - 1, 1) : 0;
    return Math.max(goldNow, nextTreasure + nextMonster);
  };
  return explore(0, dungeonDeck.length - treasures.length, 0);
};

// What a position is worth: the VP it scores today, plus a guess at what the leftovers will turn into.
const evaluate = (state: GameState, turnsLeft: number) => {
  const player = activePlayer(state);
  const current = scorePlayer(player, state.players).total;
  const future = Math.min(1, turnsLeft / 4);
  if (future <= 0) return current + player.resources.mana * 0.001;

  const { mana } = player.resources;
  const reagents = REAGENTS.reduce((sum, reagent) => sum + player.resources[reagent], 0);
  const manaWorth = 0.3 * Math.min(mana, 10) + 0.1 * Math.min(Math.max(mana - 10, 0), 20);
  const reagentWorth = 0.6 * Math.min(reagents, 6) + 0.2 * Math.min(Math.max(reagents - 6, 0), 6);
  // A lone wizard or tower is halfway to a pair.
  const loneCards = Math.abs(player.wizards.length - player.towers.length);
  const pairWorth = 2.5 * Math.min(loneCards, 2);
  const uncastWorth = player.spells.filter(spell => !spell.isCast).length * UNKNOWN_SPELL_VP;

  return current + future * (manaWorth + reagentWorth + pairWorth + uncastWorth);
};

export const listLegalActions = (state: GameState): AiAction[] => {
  const player = activePlayer(state);
  const { mana, gold } = player.resources;
  const uncastSpellIds = player.spells.filter(spell => !spell.isCast).map(spell => spell.id);
  const actions: AiAction[] = [];

  player.resourceCards.forEach(card => {
    actions.push({ action: 'gatherResources', payload: { cardId: card.id } });
  });

  REAGENTS.forEach(resource => {
    const held = player.resources[resource];
    new Set([1, Math.ceil(held / 2), held]).forEach(quantity => {
      if (held > 0) actions.push({ action: 'convertResourcesToMana', payload: { resource, quantity } });
    });
  });

  // Nobody can outbid yet, so there is no reason to offer more than the minimum.
  if (mana >= 1) {
    state.wizardsOnOffer.forEach(wizard => {
      actions.push({ action: 'recruitWizard', payload: { wizardId: wizard.id, bidAmount: 1 } });
    });
  }

  state.spellsOnOffer.forEach(spell => {
    if (mana >= spell.manaCost) actions.push({ action: 'researchSpell', payload: { spellId: spell.id, castNow: true } });
  });

  state.towersOnOffer.forEach(tower => {
    if (gold >= tower.cost) actions.push({ action: 'createTower', payload: { towerId: tower.id, paymentMethod: 'gold' } });
    if (canAfford(player, tower.reagentCost)) {
      actions.push({ action: 'createTower', payload: { towerId: tower.id, paymentMethod: 'reagents' } });
    }
  });

  state.familiarsOnOffer.forEach(familiar => {
    const payments = [
      ...(mana >= familiar.cost ? ['mana'] : []),
      ...(canAfford(player, familiar.reagentCost) ? ['reagents'] : []),
    ];
    payments.forEach(paymentMethod => {
      FAMILIAR_ACTIONS.forEach(action => {
        if (action === 'newResearch' && state.spellDeck.length + state.spellsOnOffer.length === 0) return;
        if (action === 'enterDungeon' && state.dungeonDeck.length === 0) return;
        actions.push({
          action: 'summonFamiliar',
          payload: { familiarId: familiar.id, paymentMethod, action, spellIds: uncastSpellIds },
        });
      });
    });
  });

  return actions;
};

interface Plan {
  move: AiAction;
  worth: number;
  after: GameState;
}

// Tries one move on the planning copy. Hidden outcomes count as their average.
const tryMove = (view: GameState, move: AiAction, dungeonGold: number, turnsLeft: number): Plan | null => {
  const { nextState, result } = applyPlayerAction(view, activePlayer(view).id, move.action, move.payload);
  if (!result.ok) return null;

  let bonus = 0;
  if (move.payload.action === 'enterDungeon') activePlayer(nextState).resources.gold += dungeonGold;
  if (move.payload.action === 'newResearch') {
    nextState.pendingResearch = null;
    bonus = turnsLeft > 0 ? UNKNOWN_SPELL_VP * Math.min(1, turnsLeft / 4) : 0;
  }
  return { move, after: nextState, worth: evaluate(nextState, turnsLeft) + bonus };
};

const rankMoves = (view: GameState, moves: AiAction[], turnsAhead: number, turnsLeft: number, dungeonGold: number): Plan[] => {
  const plans = moves
    .map(move => tryMove(view, move, dungeonGold, turnsLeft - 1))
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => b.worth - a.worth);
  if (turnsAhead <= 1 || turnsLeft <= 1) return plans;

  return plans.slice(0, SEARCH_WIDTH).map(plan => {
    const nextTurn: GameState = {
      ...plan.after,
      turnNumber: plan.after.turnNumber + 1,
      players: plan.after.players.map(player => ({ ...player, goldEarnedThisTurn: 0 })),
    };
    const [best] = rankMoves(nextTurn, listLegalActions(nextTurn), turnsAhead - 1, turnsLeft - 1, dungeonGold);
    // Keep a little weight on points in hand, because a rival may take the card the plan relies on.
    return best ? { ...plan, worth: 0.8 * best.worth + 0.2 * plan.worth } : plan;
  }).sort((a, b) => b.worth - a.worth);
};

export const chooseAiAction = (state: GameState, difficulty: AiDifficulty, random: Random = Math.random): AiAction => {
  const profile = PROFILES[difficulty];
  const legalActions = listLegalActions(state);
  if (random() < profile.slipChance) {
    // Pick the kind of action first, so that familiars with their many options don't crowd out the rest.
    const kind = pickRandom([...new Set(legalActions.map(move => move.action))], random);
    return pickRandom(legalActions.filter(move => move.action === kind), random);
  }
  const plans = rankMoves(
    hideDecks(state), legalActions, profile.turnsAhead, estimateTurnsLeft(state), expectedDungeonGold(state.dungeonDeck),
  );
  return plans[0].move;
};

const shouldKeepExploring = (state: GameState, difficulty: AiDifficulty, random: Random) => {
  const player = activePlayer(state);
  if (state.dungeonDeck.length === 0) return false;
  if (random() < PROFILES[difficulty].slipChance) return random() < 0.5;
  // The first monster never costs anything.
  if (player.dungeonHits === 0) return true;
  const goldAtRisk = player.dungeonDrawnThisExpedition.reduce((sum, card) => sum + (card.value ?? 0), 0);
  // Which cards are left is public. Their order is not, so only totals are used here.
  const treasures = state.dungeonDeck.filter(card => card.type === 'treasure');
  const goldLeft = treasures.reduce((sum, card) => sum + (card.value ?? 0), 0);
  const monsters = state.dungeonDeck.length - treasures.length;
  return goldLeft > monsters * goldAtRisk;
};

const exploreDungeon = (state: GameState, difficulty: AiDifficulty, random: Random) => {
  const { id } = activePlayer(state);
  let current = state;
  do {
    const { nextState, drawnCard } = drawDungeonCardState(current, id);
    current = nextState;
    if (!drawnCard) return { state: current, message: ' It was defeated and fled empty-handed.' };
  } while (shouldKeepExploring(current, difficulty, random));

  const before = activePlayer(current);
  const finished = endDungeonExpeditionState(current, id);
  const after = activePlayer(finished);
  const claimed = after.achievements.slice(before.achievements.length).map(achievement => achievement.title);
  const claimedMessage = claimed.length > 0 ? ` Achievement claimed: ${claimed.join(', ')}.` : '';
  return { state: finished, message: ` It escaped with ${after.resources.gold - before.resources.gold} gold.${claimedMessage}` };
};

const chooseResearchedSpell = (state: GameState, difficulty: AiDifficulty, random: Random): AiAction => {
  const options = state.spellsOnOffer.map(spell => ({ action: 'keepResearchedSpell', payload: { spellId: spell.id } }));
  if (random() < PROFILES[difficulty].slipChance) return pickRandom(options, random);
  // Uncast spells score nothing yet, so compare what each would be worth once cast.
  const player = activePlayer(state);
  const worthOnceCast = (move: AiAction) => {
    const spell = state.spellsOnOffer.find(card => card.id === move.payload.spellId)!;
    const withSpell = { ...player, spells: [...player.spells, { ...spell, isCast: true }] };
    const reagentsNeeded = REAGENTS.reduce((sum, reagent) => sum + spell.cost[reagent], 0);
    return scorePlayer(withSpell, state.players).total - 0.5 * reagentsNeeded;
  };
  return options.reduce((best, move) => (worthOnceCast(move) > worthOnceCast(best) ? move : best));
};

// Plays the active AI player's whole turn by the same rules as a human's, and passes the turn on.
export const playAiTurn = (state: GameState, random: Random = Math.random): GameState => {
  const player = activePlayer(state);
  const difficulty = player.aiDifficulty;
  if (!difficulty || state.gameEnded) return state;

  const move = chooseAiAction(state, difficulty, random);
  const acted = applyPlayerAction(state, player.id, move.action, move.payload);
  let current = acted.nextState;
  let message = acted.result.message;

  if (current.pendingResearch) {
    const choice = chooseResearchedSpell(current, difficulty, random);
    const kept = applyPlayerAction(current, player.id, choice.action, choice.payload);
    current = kept.nextState;
    message = kept.result.message;
  } else if (move.payload.action === 'enterDungeon') {
    const expedition = exploreDungeon(current, difficulty, random);
    current = expedition.state;
    message += expedition.message;
  }

  const aiMoves = [...(state.aiMoves ?? []), { playerId: player.id, playerName: player.name, message }];
  return { ...endTurnState(current), aiMoves: aiMoves.slice(-(state.players.length - 1)) };
};
