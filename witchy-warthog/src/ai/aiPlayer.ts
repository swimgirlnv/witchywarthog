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
  type Wizard,
} from '../contexts/GameStateContext';
import { REAGENTS } from '../cardLists/reagents';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../duel';
import { claimAchievements, scorePlayer } from '../scoring';
import type { AiDifficulty } from './difficulty';

const FAMILIAR_ACTIONS = ['scoreSchool', 'gatherResourcesAndCastSpells', 'newResearch', 'enterDungeon'] as const;

// How many of a turn's best moves the look-ahead follows up on.
const SEARCH_WIDTH = 8;
// Rough worth, in VP, of the spell that New Research will turn up.
const UNKNOWN_SPELL_VP = 1.5;

// Mana is secret by the rulebook (page 14), so rivals are guessed to have this much, whatever the board shows.
const ASSUMED_RIVAL_MANA = 15;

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

// The position after the active player of the view wins a wizard at this price.
const winWizard = (view: GameState, wizard: Wizard, price: number): GameState => {
  const before = activePlayer(view);
  const winner = {
    ...before,
    wizards: [...before.wizards, wizard],
    achievements: [...before.achievements],
    resources: { ...before.resources, mana: before.resources.mana - price },
  };
  const after = {
    ...view,
    players: view.players.map(player => (player === before ? winner : player)),
    wizardsOnOffer: view.wizardsOnOffer.filter(card => card.id !== wizard.id),
  };
  claimAchievements(after, winner);
  return after;
};

// The most the active player of the view can pay for a wizard and still be better off than with the alternative.
const highestWorthwhileBid = (view: GameState, wizard: Wizard, alternative: number, judge: (state: GameState) => number) => {
  let bid = 0;
  let tooHigh = activePlayer(view).resources.mana + 1;
  while (tooHigh - bid > 1) {
    const middle = Math.floor((bid + tooHigh) / 2);
    if (judge(winWizard(view, wizard, middle)) > alternative) bid = middle;
    else tooHigh = middle;
  }
  return bid;
};

// What each wizard on offer will probably cost, judged by how well it fits the rivals' cards.
const expectedPrices = (view: GameState, turnsLeft: number): Record<string, number> =>
  Object.fromEntries(view.wizardsOnOffer.map(wizard => {
    const rivalLimits = view.players.map((rival, seat) => {
      if (seat === view.currentPlayerIndex) return 0;
      const guess = { ...rival, resources: { ...rival.resources, mana: ASSUMED_RIVAL_MANA } };
      const rivalView = {
        ...view, currentPlayerIndex: seat, players: view.players.map(player => (player === rival ? guess : player)),
      };
      return highestWorthwhileBid(rivalView, wizard, evaluate(rivalView, turnsLeft), after => evaluate(after, turnsLeft));
    });
    return [wizard.id, Math.max(1, ...rivalLimits)];
  }));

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

  // chooseAiAction works out the real opening bid. After losing a duel, the AI does something else with its turn,
  // so that it can't keep everyone bidding.
  if (mana >= 1 && !lostOwnDuel(state)) {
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

// Averages for what the AI can't know, worked out once per move.
interface Outlook {
  dungeonGold: number;
  wizardPrices: Record<string, number>;
}

interface Plan {
  move: AiAction;
  worth: number;
  after: GameState;
}

// Tries one move on the planning copy. Hidden outcomes count as their average.
const tryMove = (view: GameState, move: AiAction, { dungeonGold, wizardPrices }: Outlook, turnsLeft: number): Plan | null => {
  if (move.action === 'recruitWizard') {
    const wizard = view.wizardsOnOffer.find(card => card.id === move.payload.wizardId);
    if (!wizard || wizardPrices[wizard.id] > activePlayer(view).resources.mana) return null;
    const after = winWizard(view, wizard, wizardPrices[wizard.id]);
    return { move, after, worth: evaluate(after, turnsLeft) };
  }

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

const rankMoves = (view: GameState, moves: AiAction[], turnsAhead: number, turnsLeft: number, outlook: Outlook): Plan[] => {
  const plans = moves
    .map(move => tryMove(view, move, outlook, turnsLeft - 1))
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => b.worth - a.worth);
  if (turnsAhead <= 1 || turnsLeft <= 1) return plans;

  return plans.slice(0, SEARCH_WIDTH)
    .map(plan => ({ ...plan, worth: lookAhead(plan.after, plan.worth, turnsAhead - 1, turnsLeft - 1, outlook) }))
    .sort((a, b) => b.worth - a.worth);
};

// Judges a position by the best that the active player's next turns can make of it.
const lookAhead = (after: GameState, worthNow: number, turnsAhead: number, turnsLeft: number, outlook: Outlook): number => {
  if (turnsAhead < 1 || turnsLeft < 1) return worthNow;
  const nextTurn: GameState = {
    ...after,
    turnNumber: after.turnNumber + 1,
    players: after.players.map(player => ({ ...player, goldEarnedThisTurn: 0 })),
  };
  const [best] = rankMoves(nextTurn, listLegalActions(nextTurn), turnsAhead, turnsLeft, outlook);
  // Keep a little weight on points in hand, because a rival may take the card the plan relies on.
  return best ? 0.8 * best.worth + 0.2 * worthNow : worthNow;
};

const randomBid = (lowest: number, mana: number, random: Random) =>
  Math.min(mana, lowest + Math.floor(random() * 3));

export const chooseAiAction = (state: GameState, difficulty: AiDifficulty, random: Random = Math.random): AiAction => {
  const profile = PROFILES[difficulty];
  const legalActions = listLegalActions(state);
  if (random() < profile.slipChance) {
    // Pick the kind of action first, so that familiars with their many options don't crowd out the rest.
    const kind = pickRandom([...new Set(legalActions.map(move => move.action))], random);
    const move = pickRandom(legalActions.filter(candidate => candidate.action === kind), random);
    if (kind !== 'recruitWizard') return move;
    return { ...move, payload: { ...move.payload, bidAmount: randomBid(1, activePlayer(state).resources.mana, random) } };
  }

  const view = hideDecks(state);
  const turnsLeft = estimateTurnsLeft(state);
  const wizardPrices = expectedPrices(view, turnsLeft);
  const outlook = { dungeonGold: expectedDungeonGold(state.dungeonDeck), wizardPrices };
  const [bestOther] = rankMoves(
    view, legalActions.filter(move => move.action !== 'recruitWizard'), profile.turnsAhead, turnsLeft, outlook,
  );
  const judge = (after: GameState) =>
    lookAhead(after, evaluate(after, turnsLeft - 1), profile.turnsAhead - 1, turnsLeft - 1, outlook);

  // Losing a duel still leaves the turn free, so it is worth starting one for any wizard that beats the best other move.
  const [target] = legalActions
    .filter(move => move.action === 'recruitWizard')
    .map(move => {
      const wizard = view.wizardsOnOffer.find(card => card.id === move.payload.wizardId)!;
      return { move, price: wizardPrices[wizard.id], limit: highestWorthwhileBid(view, wizard, bestOther.worth, judge) };
    })
    .filter(({ limit }) => limit >= 1)
    .sort((a, b) => (b.limit - b.price) - (a.limit - a.price));
  if (!target) return bestOther.move;

  const goal = Math.min(target.limit, target.price);
  // Against one rival the opening bid is the only one, so it has to be good enough. Otherwise start low.
  const bidAmount = state.players.length === 2 ? goal : Math.ceil(goal / 3);
  return { ...target.move, payload: { ...target.move.payload, bidAmount } };
};

// Decides on the bid of the AI whose turn it is in a duel. Returns null to pass.
export const chooseAiBid = (state: GameState, difficulty: AiDifficulty, random: Random = Math.random): number | null => {
  const wizard = duelWizard(state);
  const { duel } = state;
  if (!duel || !wizard) return null;
  const seat = state.players.findIndex(player => player.id === duel.bidderId);
  const { mana } = state.players[seat].resources;
  const lowest = duel.highestBid + 1;

  if (random() < PROFILES[difficulty].slipChance) {
    // A careless bidder still keeps half of its mana.
    return lowest <= mana / 2 && random() < 0.75 ? randomBid(lowest, Math.floor(mana / 2), random) : null;
  }

  const view = { ...hideDecks(state), duel: null, currentPlayerIndex: seat };
  const isStarter = duel.bidderId === duel.starterId;
  const { turnsAhead } = PROFILES[difficulty];
  const turnsLeft = estimateTurnsLeft(state);
  const outlook = { dungeonGold: expectedDungeonGold(state.dungeonDeck), wizardPrices: expectedPrices(view, turnsLeft) };
  // Winning uses up the starter's turn. In the last round, players who sit before the starter have had their final turn.
  const isOutOfTurns = isDeckDepleted(state) && seat < state.currentPlayerIndex;
  const turnsAfter = isStarter ? turnsLeft - 1 : isOutOfTurns ? 0 : turnsLeft;
  const judge = (after: GameState) => lookAhead(after, evaluate(after, turnsAfter), turnsAhead - 1, turnsAfter, outlook);

  // Losing leaves the starter free to take the next best action.
  const alternative = isStarter
    ? rankMoves(view, listLegalActions(view).filter(move => move.action !== 'recruitWizard'), turnsAhead, turnsLeft, outlook)[0].worth
    : judge(view);
  const limit = highestWorthwhileBid(view, wizard, alternative, judge);
  if (limit < lowest) return null;
  // The starter of a two-player duel can't answer, so there is no need to go higher.
  if (state.players.length === 2) return lowest;
  // Raising by part of what is left keeps the duel short without overpaying much.
  return duel.highestBid + Math.ceil((limit - duel.highestBid) / 3);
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

// The player the game is waiting for: the next bidder during a duel, otherwise whoever's turn it is.
export const playerToMove = (state: GameState): Player =>
  state.players.find(player => player.id === state.duel?.bidderId) ?? activePlayer(state);

const finishAiTurn = (state: GameState, message: string): GameState => {
  const player = activePlayer(state);
  const otherMoves = (state.aiMoves ?? []).filter(move => move.playerId !== player.id);
  return { ...endTurnState(state), aiMoves: [...otherMoves, { playerId: player.id, playerName: player.name, message }] };
};

// Plays the next step of an AI player by the same rules as a human's: a bid, a pass, or a turn.
// A turn that starts a duel goes on in later steps, once everyone has bid.
export const playAiStep = (state: GameState, random: Random = Math.random): GameState => {
  const player = playerToMove(state);
  const difficulty = player.aiDifficulty;
  if (!difficulty || state.gameEnded) return state;

  if (state.duel) {
    const bidAmount = chooseAiBid(state, difficulty, random);
    return bidAmount === null
      ? applyPlayerAction(state, player.id, 'passDuel').nextState
      : applyPlayerAction(state, player.id, 'bidInDuel', { bidAmount }).nextState;
  }
  if (wonOwnDuel(state)) return finishAiTurn(state, state.lastDuel?.message ?? '');

  const move = chooseAiAction(state, difficulty, random);
  const acted = applyPlayerAction(state, player.id, move.action, move.payload);
  if (move.action === 'recruitWizard') return acted.nextState;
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

  return finishAiTurn(current, message);
};
