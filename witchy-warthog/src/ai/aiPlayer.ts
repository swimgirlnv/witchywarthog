import {
  applyPlayerAction,
  drawDungeonCardState,
  endDungeonExpeditionState,
  endTurnState,
  turnIsDone,
  type GameState,
  type Player,
  type ResourceOptions,
  type Wizard,
} from '../contexts/GameStateContext';
import { REAGENTS, noReagents, reagentBundle, type Reagent } from '../cardLists/reagents';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../duel';
import {
  canCastSpell, canDelve, canPay, castCount, familiarPrice, gatherLimit, hasCast, isFinalRound, reagentTotal, researchCost,
  roundsUntilTimeIsUp, shownReagents, storageLimit, towerPrice,
} from '../rules';
import { DUEL_PRIZE_GOLD, hasRule } from '../houseRules';
import { claimAchievements } from '../scoring';
import { hideSecretQuests } from '../secretQuests';
import { FAMILIAR_POWERS, familiarPowerIsOpen, isInDungeon, isPickingStart, promptFor, type PromptView } from '../spellEffects';
import { random as luck } from '../random';
import { characterOf } from './characters';
import type { AiDifficulty } from './difficulty';
import {
  ASSUMED_RIVAL_MANA, UNKNOWN_SPELL_VP, evaluate, expectedDungeonVp, isWorthDrawing, neededReagents, pickReagents, planCast, rivalStanding, type View,
} from './worth';
import { actionsPerTurn, areTeammates, foesOf, isQueen, isTeamGame } from '../team';

// How many of a turn's best moves the look-ahead follows up on.
const SEARCH_WIDTH = 8;
type Random = () => number;

interface Profile {
  // Chance of making a random move instead of a considered one.
  slipChance: number;
  // How many of its own turns it plans for, including this one.
  turnsAhead: number;
  // How much it values mana that it can spend later.
  manaWeight: number;
}

const PROFILES: Record<AiDifficulty, Profile> = {
  beginner: { slipChance: 1, turnsAhead: 1, manaWeight: 1 },
  medium: { slipChance: 0.4, turnsAhead: 1, manaWeight: 0.35 },
  advanced: { slipChance: 0, turnsAhead: 1, manaWeight: 0.35 },
  expert: { slipChance: 0, turnsAhead: 2, manaWeight: 1.5 },
};

export interface AiAction {
  action: string;
  payload: Record<string, unknown>;
}

const pickRandom = <T,>(items: T[], random: Random): T => items[Math.floor(random() * items.length)];

const activePlayer = (state: GameState) => state.players[state.currentPlayerIndex];

// The AI plans with this copy, so it never sees face-down cards or secret quests that the human can't see either.
// The dungeon keeps its cards, because which ones are left is public, but they are sorted.
// When a move is worked out for a person, level says how well to play for them.
export const hideDecks = (state: GameState, level?: AiDifficulty, seat = state.currentPlayerIndex): View => ({
  ...state,
  players: hideSecretQuests(state.players, state.players[seat].id),
  manaWeight: level ? PROFILES[level].manaWeight
    : (state as View).manaWeight ?? PROFILES[activePlayer(state).aiDifficulty ?? 'advanced'].manaWeight,
  resourceDeck: [],
  resourceDiscard: [],
  towerDeck: [],
  wizardDeck: [],
  familiarDeck: [],
  spellDeck: [],
  dungeonDeck: [...state.dungeonDeck].sort((a, b) => a.id.localeCompare(b.id)),
});

// How many more turns each player is likely to get. Only uses deck sizes, which everyone can see.
export const estimateTurnsLeft = (state: GameState) => {
  // The game ends with this round.
  if (isFinalRound(state)) return 1;
  const smallestPile = Math.min(
    state.wizardDeck.length + state.wizardsOnOffer.length,
    state.towerDeck.length + state.towersOnOffer.length,
    state.spellDeck.length + state.spellsOnOffer.length,
    state.familiarDeck.length + state.familiarsOnOffer.length,
  );
  // Roughly two of every five turns take a card from the pile that runs out first.
  const actions = state.players.reduce((sum, player) => sum + actionsPerTurn(state, player), 0);
  const rounds = Math.max(1, Math.round(smallestPile / (actions * 0.4)));
  return Math.min(rounds, 1 + roundsUntilTimeIsUp(state));
};

// The position after the active player of the view wins a wizard at this price.
export const winWizard = (view: View, wizard: Wizard, price: number): View => {
  const before = activePlayer(view);
  const winner = {
    ...before,
    wizards: [...before.wizards, wizard],
    achievements: [...before.achievements],
    resources: {
      ...before.resources,
      mana: before.resources.mana - price,
      gold: before.resources.gold + (hasRule(view, 'duelPrize') ? DUEL_PRIZE_GOLD : 0),
    },
  };
  const after = {
    ...view,
    players: view.players.map(player => (player === before ? winner : player)),
    wizardsOnOffer: view.wizardsOnOffer.filter(card => card.id !== wizard.id),
  };
  after.players = after.players.map(player => {
    const leaks = castCount(player, 'manaLeak');
    return leaks === 0 ? player : { ...player, resources: { ...player.resources, mana: player.resources.mana + 5 * leaks } };
  });
  claimAchievements(after, after.players[after.currentPlayerIndex]);
  return after;
};

// The most the active player of the view can pay for a wizard and still be better off than with the alternative.
const highestWorthwhileBid = (view: View, wizard: Wizard, alternative: number, judge: (state: View) => number) => {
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
const expectedPrices = (view: View, turnsLeft: number): Record<string, number> =>
  Object.fromEntries(view.wizardsOnOffer.map(wizard => {
    const rivalLimits = view.players.map((rival, seat) => {
      if (seat === view.currentPlayerIndex || areTeammates(view, rival, activePlayer(view))) return 0;
      const guess = { ...rival, resources: { ...rival.resources, mana: ASSUMED_RIVAL_MANA } };
      const rivalView = {
        ...view, currentPlayerIndex: seat, players: view.players.map(player => (player === rival ? guess : player)),
      };
      return highestWorthwhileBid(rivalView, wizard, evaluate(rivalView, turnsLeft), after => evaluate(after, turnsLeft));
    });
    return [wizard.id, Math.max(1, ...rivalLimits)];
  }));

// Ways to play one gather card: the reagents the player needs most, or the ones that sell best.
const gatherMoves = (state: GameState, player: Player): AiAction[] => {
  const halves = hasCast(player, 'miracle') ? [false, true] : [false];
  const moves = player.resourceCards.flatMap(card => halves.flatMap(swapHalves => {
    const shown = shownReagents(state, swapHalves ? card.increase : card.gather);
    const limit = gatherLimit(state, player, shown);
    return [player, { ...player, spells: [] }].map(needs => {
      const take = pickReagents(needs, state.resources, shown, limit, 'best');
      const everything = reagentBundle(() => 1);
      const wish = pickReagents(needs, state.resources, everything, 1, 'best');
      const bonus = REAGENTS.find(reagent => wish[reagent] > 0);
      return { action: 'gatherResources', payload: { cardId: card.id, take, bonus, swapHalves } };
    });
  }));
  const isNew = (move: AiAction, index: number) =>
    moves.findIndex(other => JSON.stringify(other) === JSON.stringify(move)) === index;
  return moves.filter(isNew);
};

const convertMoves = (state: GameState, player: Player): AiAction[] => {
  const byValue = [...REAGENTS].sort((a, b) =>
    player.resources[b] * state.resources[b] - player.resources[a] * state.resources[a]);
  const canPair = hasCast(player, 'adeptConversion');
  const moves: AiAction[] = REAGENTS.flatMap(resource => {
    const held = player.resources[resource];
    if (held === 0) return [];
    const other = canPair ? byValue.find(reagent => reagent !== resource && player.resources[reagent] > 0) : undefined;
    const second = other ? { second: { resource: other, quantity: player.resources[other] } } : {};
    return [...new Set([1, Math.ceil(held / 2), held])]
      .map(quantity => ({ action: 'convertResourcesToMana', payload: { resource, quantity, ...second } }));
  });
  // Any mix sells for 1 mana each: everything, or what no uncast spell asks for. One kind alone never sells for less.
  const needed = neededReagents(player);
  const spare = reagentBundle(reagent => Math.max(0, player.resources[reagent] - needed[reagent]));
  const everything = reagentBundle(reagent => player.resources[reagent]);
  (reagentTotal(spare) < reagentTotal(everything) ? [everything, spare] : [everything])
    .filter(mix => REAGENTS.filter(reagent => mix[reagent] > 0).length > 1)
    .forEach(mix => moves.push({ action: 'convertResourcesToMana', payload: { mix } }));
  if (!hasCast(player, 'transform')) return moves;
  // Trading 2 for 1 only pays when the reagent sells for more than twice as much.
  REAGENTS.forEach((to: Reagent) => REAGENTS.forEach((from: Reagent) => {
    const count = Math.floor(player.resources[from] / 2);
    if (from === to || count === 0 || state.resources[to] <= 2 * state.resources[from]) return;
    moves.push({
      action: 'convertResourcesToMana',
      payload: { resource: to, quantity: player.resources[to] + count, transform: { from, to, count } },
    });
  }));
  return moves;
};

export const listLegalActions = (state: GameState): AiAction[] => {
  const player = activePlayer(state);
  const { mana, gold } = player.resources;
  const actions: AiAction[] = [...gatherMoves(state, player), ...convertMoves(state, player)];

  // chooseAiAction works out the real opening bid. After losing a duel, the AI does something else with its turn,
  // so that it can't keep everyone bidding. A duel would also cut a bonus action from Haste short.
  // The Queen has several actions, and duels with the last one.
  const isLastAction = !state.bonusActions || (isTeamGame(state) && isQueen(player) && Boolean(state.hasActed) && state.bonusActions === 1);
  if (mana >= 1 && !lostOwnDuel(state) && isLastAction) {
    state.wizardsOnOffer.forEach(wizard => {
      actions.push({ action: 'recruitWizard', payload: { wizardId: wizard.id, bidAmount: 1 } });
    });
  }

  state.spellsOnOffer.forEach(spell => {
    if (mana < researchCost(state)) return;
    const canCast = canCastSpell(player, { ...spell, isCast: false });
    (canCast ? [true, false] : [false]).forEach(castNow => {
      actions.push({ action: 'researchSpell', payload: { spellId: spell.id, castNow } });
    });
  });

  state.towersOnOffer.forEach(tower => {
    const price = towerPrice(player, tower);
    if (gold >= price.gold) actions.push({ action: 'createTower', payload: { towerId: tower.id, paymentMethod: 'gold' } });
    if (canPay(player.resources, price.reagents)) {
      actions.push({ action: 'createTower', payload: { towerId: tower.id, paymentMethod: 'reagents' } });
    }
  });

  state.familiarsOnOffer.filter(familiar => mana >= familiarPrice(state, player, familiar)).forEach(familiar => {
    FAMILIAR_POWERS.filter(power => familiarPowerIsOpen(state, power)).forEach(action => {
      actions.push({ action: 'summonFamiliar', payload: { familiarId: familiar.id, action } });
    });
  });

  if (canDelve(state, player)) actions.push({ action: 'enterDungeon', payload: {} });

  return actions;
};

// Averages for what the AI can't know, worked out once per move.
export interface Outlook {
  dungeonVp: number;
  wizardPrices: Record<string, number>;
}

const withPlayer = (view: View, player: Player): View => ({
  ...view, players: view.players.map((other, seat) => (seat === view.currentPlayerIndex ? player : other)),
});

// Answers every open question on the planning copy the way the AI probably would.
const settlePlan = (start: View, turnsLeft: number, outlook: Outlook): View => {
  let view: View = start;
  if (view.pendingResearch) {
    view = { ...view, pendingResearch: null, extraVp: (view.extraVp ?? 0) + (turnsLeft > 0 ? UNKNOWN_SPELL_VP * Math.min(1, turnsLeft / 4) : 0) };
  }
  while (view.prompts?.length) {
    const prompt = view.prompts[view.prompts.length - 1];
    const player = activePlayer(view);
    const rest: View = { ...view, prompts: view.prompts.slice(0, -1) };
    if (prompt.kind === 'cast') {
      const worthNow = evaluate(rest, turnsLeft);
      const [best] = player.spells.filter(spell => canCastSpell(player, spell))
        .map(spell => planCast(rest, player, spell, turnsLeft))
        .map(after => ({ after, worth: evaluate(after, turnsLeft) }))
        .sort((a, b) => b.worth - a.worth);
      if (!best || best.worth <= worthNow) view = rest;
      else view = prompt.many ? { ...best.after, prompts: view.prompts } : best.after;
    } else if (prompt.kind === 'storage') {
      const over = reagentTotal(player.resources) - storageLimit(player);
      view = over <= 0 ? rest : withPlayer(rest, without(player, pickReagents(player, view.resources, player.resources, over, 'worst')));
    } else if (prompt.kind === 'dungeon') {
      const { resources } = player;
      view = withPlayer(rest, { ...player, resources: { ...resources, gold: resources.gold + outlook.dungeonVp } });
    } else {
      view = bestAnswer(view, turnsLeft, outlook)?.after ?? rest;
    }
  }
  return view;
};

const without = (player: Player, given: ResourceOptions): Player => {
  const resources = { ...player.resources };
  REAGENTS.forEach(reagent => { resources[reagent] -= given[reagent]; });
  return { ...player, resources };
};

// Hurting the leader helps too, though less than scoring.
const LEADER_WEIGHT = 0.5;
const RIVAL_WEIGHT = 0.1;
const rivalsWorth = (state: GameState) => {
  const standings = foesOf(state, activePlayer(state)).map(rival => rivalStanding(state, rival));
  return standings.length === 0 ? 0 : LEADER_WEIGHT * Math.max(...standings) + RIVAL_WEIGHT * standings.reduce((sum, vp) => sum + vp, 0);
};

// These hit something that the AI can't see or measure, so it aims them at the rival with the most points.
const AIMED_AT_LEADER = ['manaDrain', 'obscure'];

export interface Answer {
  payload: { choiceId?: string; reagents?: ResourceOptions };
  worth: number;
  after: View;
}

const answersTo = (state: GameState, { choices, pick }: PromptView): Answer['payload'][] => {
  if (!pick) return choices.map(({ id }) => ({ choiceId: id }));
  const player = activePlayer(state);
  const total = reagentTotal(pick.from);
  const amounts = pick.exactly !== undefined
    ? [pick.exactly]
    : Array.from({ length: Math.floor(total / 2) + 1 }, (_, index) => 2 * index);
  return amounts.map(amount => ({ reagents: pickReagents(player, state.resources, pick.from, amount, 'worst') }));
};

// Tries every answer to the current question. Which cards a spell reveals is only known once it has been cast.
const bestAnswer = (state: View, turnsLeft: number, outlook: Outlook): Answer | null =>
  rankAnswers(state, turnsLeft, outlook)[0] ?? null;

export const rankAnswers = (state: View, turnsLeft: number, outlook: Outlook): Answer[] => {
  const question = promptFor(state);
  if (!question) return [];
  const player = activePlayer(state);
  const { prompt } = question;
  const leader = prompt.kind === 'spell' && AIMED_AT_LEADER.includes(prompt.effect)
    ? foesOf(state, player).reduce((best, rival) => (rivalStanding(state, rival) > rivalStanding(state, best) ? rival : best))
    : null;

  const answers: Answer[] = [];
  answersTo(state, question).forEach(payload => {
    if (leader && payload.choiceId !== leader.id) return;
    let next: View;
    if (prompt.kind === 'cast') {
      // Judge a spell before knowing its target or what it reveals.
      const spell = player.spells.find(card => card.id === payload.choiceId);
      const rest: View = { ...state, prompts: state.prompts?.slice(0, spell && prompt.many ? undefined : -1) };
      next = hideDecks(spell ? planCast(rest, player, spell, turnsLeft) : rest);
    } else {
      const { nextState, result } = applyPlayerAction(state, player.id, 'choose', payload);
      if (!result.ok) return;
      next = hideDecks(nextState);
    }
    const after = settlePlan(next, turnsLeft, outlook);
    const worth = evaluate(after, turnsLeft) - rivalsWorth(after);
    answers.push({ payload, worth, after });
  });
  // The first one wins a tie.
  return answers.sort((a, b) => b.worth - a.worth);
};

export interface Plan {
  move: AiAction;
  worth: number;
  after: View;
}

// Tries one move on the planning copy. Hidden outcomes count as their average.
export const tryMove = (view: View, move: AiAction, outlook: Outlook, turnsLeft: number): Plan | null => {
  if (move.action === 'recruitWizard') {
    const wizard = view.wizardsOnOffer.find(card => card.id === move.payload.wizardId);
    const price = wizard && outlook.wizardPrices[wizard.id];
    if (!wizard || !price || price > activePlayer(view).resources.mana) return null;
    const after = winWizard(view, wizard, price);
    return { move, after, worth: evaluate(after, turnsLeft) };
  }

  // Cast by the averages, because the real effect may need a target.
  const { castNow } = move.payload;
  const { nextState, result } = applyPlayerAction(view, activePlayer(view).id, move.action, { ...move.payload, castNow: false });
  if (!result.ok) return null;
  const player = activePlayer(nextState);
  const spell = castNow ? player.spells.find(card => card.id === move.payload.spellId) : undefined;
  const after = settlePlan(spell ? planCast(nextState, player, spell, turnsLeft) : nextState, turnsLeft, outlook);
  return { move, after, worth: evaluate(after, turnsLeft) };
};

export const rankMoves = (view: View, moves: AiAction[], turnsAhead: number, turnsLeft: number, outlook: Outlook): Plan[] => {
  const plans = moves
    .map(move => tryMove(view, move, outlook, turnsLeft - 1))
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => b.worth - a.worth);
  if (turnsAhead <= 1 || turnsLeft <= 1) return plans;

  return plans.slice(0, SEARCH_WIDTH)
    .map(plan => ({ ...plan, worth: lookAhead(plan.after, plan.worth, turnsAhead - 1, turnsLeft - 1, outlook) }))
    .sort((a, b) => b.worth - a.worth);
};

export const startNextTurn = (after: View): View => ({
  ...after,
  turnNumber: after.turnNumber + 1,
  hasActed: false,
  bonusActions: 0,
  players: after.players.map(player => ({ ...player, goldEarnedThisTurn: 0 })),
});

// Judges a position by the best that the active player's next turns can make of it.
export const lookAhead = (after: View, worthNow: number, turnsAhead: number, turnsLeft: number, outlook: Outlook): number => {
  if (turnsAhead < 1 || turnsLeft < 1) return worthNow;
  const nextTurn = startNextTurn(after);
  const [best] = rankMoves(nextTurn, listLegalActions(nextTurn), turnsAhead, turnsLeft, outlook);
  // Keep a little weight on points in hand, because a rival may take the card the plan relies on.
  return best ? 0.8 * best.worth + 0.2 * worthNow : worthNow;
};

// A character has a taste for one kind of move and picks it when it is about as good as the best one.
// In VP, and small on purpose: the difficulty decides how strong an AI player is, not the character.
const TASTE_VP = 0.75;
// A duelist bids a little more than a wizard is worth to them. Starting more duels would make them clearly weaker.
const BIDDING_TASTE_VP = 1.5;
const tasteFor = (player: Player, move: AiAction) => (characterOf(player)?.likes(move) ? TASTE_VP : 0);
// A careless player often follows their taste instead of looking for a good move.
const WHIM_CHANCE = 0.2;

const randomBid = (lowest: number, mana: number, random: Random) =>
  Math.min(mana, lowest + Math.floor(random() * 3));

export interface Target {
  move: AiAction;
  wizard: Wizard;
  // What the wizard will probably cost, and the most that is worth paying.
  price: number;
  limit: number;
}

// Everything the active player could do, weighed by how a player of this level thinks.
export const weighMoves = (state: GameState, legalActions: AiAction[], difficulty: AiDifficulty) => {
  const { turnsAhead } = PROFILES[difficulty];
  const player = activePlayer(state);
  const view = hideDecks(state, difficulty);
  const turnsLeft = estimateTurnsLeft(state);
  const wizardPrices = expectedPrices(view, turnsLeft);
  const outlook: Outlook = { dungeonVp: expectedDungeonVp(player, state.dungeonDeck), wizardPrices };
  const others = rankMoves(
    view, legalActions.filter(move => move.action !== 'recruitWizard'), turnsAhead, turnsLeft, outlook,
  ).map(plan => ({ ...plan, worth: plan.worth + tasteFor(player, plan.move) })).sort((a, b) => b.worth - a.worth);
  const bestOther = others[0];
  // What a position is worth once this turn is over.
  const judge = (after: View) =>
    lookAhead(after, evaluate(after, turnsLeft - 1), turnsAhead - 1, turnsLeft - 1, outlook);

  // Losing a duel still leaves the turn free, so it is worth starting one for any wizard that beats the best other move.
  const targets: Target[] = legalActions
    .filter(move => move.action === 'recruitWizard')
    .map(move => {
      const wizard = view.wizardsOnOffer.find(card => card.id === move.payload.wizardId)!;
      return { move, wizard, price: wizardPrices[wizard.id], limit: highestWorthwhileBid(view, wizard, bestOther.worth, judge) };
    })
    .filter(({ limit }) => limit >= 1)
    .sort((a, b) => (b.limit - b.price) - (a.limit - a.price));
  return { view, turnsLeft, outlook, bestOther, targets, judge };
};

export const chooseAiAction = (state: GameState, difficulty: AiDifficulty, random: Random = luck): AiAction => {
  const profile = PROFILES[difficulty];
  const legalActions = listLegalActions(state);
  if (random() < profile.slipChance) {
    const favorites = legalActions.filter(move => tasteFor(activePlayer(state), move) > 0);
    const options = favorites.length > 0 && random() < WHIM_CHANCE ? favorites : legalActions;
    // Pick the kind of action first, so that familiars with their many options don't crowd out the rest.
    const kind = pickRandom([...new Set(options.map(move => move.action))], random);
    const move = pickRandom(options.filter(candidate => candidate.action === kind), random);
    if (kind !== 'recruitWizard') return move;
    return { ...move, payload: { ...move.payload, bidAmount: randomBid(1, activePlayer(state).resources.mana, random) } };
  }

  const { bestOther, targets: [target] } = weighMoves(state, legalActions, difficulty);
  if (!target) return bestOther.move;

  const goal = Math.min(target.limit, target.price);
  // Against one rival the opening bid is the only one, so it has to be good enough. Otherwise start low.
  const bidAmount = state.players.length === 2 ? goal : Math.ceil(goal / 3);
  return { ...target.move, payload: { ...target.move.payload, bidAmount } };
};

// Picks the 2 starting reagents that make the best opening possible.
export const chooseStart = (state: GameState, difficulty: AiDifficulty, random: Random = luck): ResourceOptions => {
  const pairs = REAGENTS.flatMap((one, index) => REAGENTS.slice(index + 1).map(other =>
    ({ ...noReagents(), [one]: 1, [other]: 1 } as ResourceOptions)));
  const { slipChance, turnsAhead } = PROFILES[difficulty];
  if (random() < slipChance) return pickRandom(pairs, random);

  const view: View = { ...hideDecks(state), prompts: [] };
  const player = activePlayer(view);
  const turnsLeft = estimateTurnsLeft(state);
  const outlook = { dungeonVp: expectedDungeonVp(player, state.dungeonDeck), wizardPrices: expectedPrices(view, turnsLeft) };
  const worthOf = (pair: ResourceOptions) => {
    const after = withPlayer(view, { ...player, resources: { ...player.resources, ...pair } });
    return rankMoves(after, listLegalActions(after), turnsAhead, turnsLeft, outlook)[0].worth;
  };
  // In random order, so that equally good pairs all get their turn.
  const [best] = pairs.map(pair => ({ pair, worth: worthOf(pair), tie: random() }))
    .sort((a, b) => b.worth - a.worth || a.tie - b.tie);
  return best.pair;
};

// The most that whoever is up in a duel should pay, by how a player of this level thinks.
export const weighBid = (state: GameState, difficulty: AiDifficulty) => {
  const wizard = duelWizard(state);
  const { duel } = state;
  if (!duel || !wizard) return null;
  const seat = state.players.findIndex(player => player.id === duel.bidderId);
  // Everyone minds their mana in a duel, or the short-sighted levels would spend it all on one wizard.
  const manaWeight = Math.max(1, PROFILES[difficulty].manaWeight);
  const view: View = { ...hideDecks(state, undefined, seat), manaWeight, duel: null, currentPlayerIndex: seat };
  const isStarter = duel.bidderId === duel.starterId;
  const { turnsAhead } = PROFILES[difficulty];
  const turnsLeft = estimateTurnsLeft(state);
  const outlook = {
    dungeonVp: expectedDungeonVp(state.players[seat], state.dungeonDeck), wizardPrices: expectedPrices(view, turnsLeft),
  };
  // Winning uses up the starter's turn. In the last round, players who sit before the starter have had their final turn.
  const isOutOfTurns = isFinalRound(state) && seat < state.currentPlayerIndex;
  const turnsAfter = isStarter ? turnsLeft - 1 : isOutOfTurns ? 0 : turnsLeft;
  const judge = (after: View) => lookAhead(after, evaluate(after, turnsAfter), turnsAhead - 1, turnsAfter, outlook);

  // Losing leaves the starter free to take the next best action.
  const alternative = isStarter
    ? rankMoves(view, listLegalActions(view).filter(move => move.action !== 'recruitWizard'), turnsAhead, turnsLeft, outlook)[0].worth
    : judge(view);
  const taste = characterOf(state.players[seat])?.likes({ action: 'recruitWizard', payload: {} }) ? BIDDING_TASTE_VP : 0;
  const limit = highestWorthwhileBid(view, wizard, alternative - taste, judge);
  return { view, wizard, seat, limit, alternative, judge };
};

// Decides on the bid of the AI whose turn it is in a duel. Returns null to pass.
export const chooseAiBid = (state: GameState, difficulty: AiDifficulty, random: Random = luck): number | null => {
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

  const { limit } = weighBid(state, difficulty)!;
  if (limit < lowest) return null;
  // The starter of a two-player duel can't answer, so there is no need to go higher.
  if (state.players.length === 2) return lowest;
  // Raising by part of what is left keeps the duel short without overpaying much.
  return duel.highestBid + Math.ceil((limit - duel.highestBid) / 3);
};

const exploreDungeon = (state: GameState, difficulty: AiDifficulty, random: Random) => {
  const { id } = activePlayer(state);
  const keepGoing = (current: GameState) => {
    if (current.dungeonDeck.length === 0) return false;
    if (random() < PROFILES[difficulty].slipChance) return random() < 0.5;
    return isWorthDrawing(activePlayer(current), current.dungeonDeck);
  };

  let current = state;
  // A person who left can have drawn some cards already.
  while (activePlayer(current).dungeonDrawnThisExpedition.length === 0 || keepGoing(current)) {
    const { nextState, drawnCard } = drawDungeonCardState(current, id);
    current = nextState;
    if (!drawnCard) return { state: current, message: 'It was defeated and fled empty-handed.' };
  }

  const before = activePlayer(current);
  const finished = endDungeonExpeditionState(current, id);
  const after = activePlayer(finished);
  const items = after.dungeonTreasures.slice(before.dungeonTreasures.length).filter(card => card.type === 'item').map(card => card.description);
  const loot = [`${after.resources.gold - before.resources.gold} gold`, ...items].join(', ');
  const claimed = after.achievements.slice(before.achievements.length).map(achievement => achievement.title);
  const claimedMessage = claimed.length > 0 ? ` Achievement claimed: ${claimed.join(', ')}.` : '';
  return { state: finished, message: `It escaped with ${loot}.${claimedMessage}` };
};

const chooseResearchedSpell = (state: GameState, difficulty: AiDifficulty, random: Random): AiAction => {
  const options = state.spellsOnOffer.map(spell => ({ action: 'keepResearchedSpell', payload: { spellId: spell.id } }));
  if (random() < PROFILES[difficulty].slipChance) return pickRandom(options, random);
  const player = activePlayer(state);
  const turnsLeft = estimateTurnsLeft(state);
  const worthOf = (move: AiAction) => {
    const spell = state.spellsOnOffer.find(card => card.id === move.payload.spellId)!;
    return evaluate(withPlayer(state, { ...player, spells: [...player.spells, spell] }), turnsLeft);
  };
  return options.reduce((best, move) => (worthOf(move) > worthOf(best) ? move : best));
};

const answerPrompt = (state: GameState, question: PromptView, difficulty: AiDifficulty, random: Random): AiAction => {
  const payload = random() < PROFILES[difficulty].slipChance
    ? pickRandom(answersTo(state, question), random)
    : bestAnswer(state, estimateTurnsLeft(state) - 1, {
      dungeonVp: expectedDungeonVp(activePlayer(state), state.dungeonDeck), wizardPrices: {},
    })?.payload ?? answersTo(state, question)[0];
  return { action: 'choose', payload };
};

// Goes through everything the last action left open, such as a spell to cast, its target or a trip into the dungeon.
export const finishAction = (state: GameState, difficulty: AiDifficulty, random: Random) => {
  const { id } = activePlayer(state);
  const messages: string[] = [];
  let current = state;
  while (current.pendingResearch || current.prompts?.length) {
    const question = promptFor(current);
    if (!current.pendingResearch && isInDungeon(current)) {
      const expedition = exploreDungeon(current, difficulty, random);
      current = expedition.state;
      messages.push(expedition.message);
      continue;
    }
    if (!current.pendingResearch && !question) break;
    const move = current.pendingResearch
      ? chooseResearchedSpell(current, difficulty, random)
      : answerPrompt(current, question!, difficulty, random);
    const { nextState, result } = applyPlayerAction(current, id, move.action, move.payload);
    // Can't happen while the choices come from the game itself, but a stuck AI would freeze the whole game.
    if (!result.ok) return { state: { ...current, pendingResearch: null, prompts: [] }, messages };
    current = nextState;
    messages.push(result.message);
  }
  return { state: current, messages };
};

// The player the game is waiting for: the next bidder during a duel, otherwise whoever's turn it is.
export const playerToMove = (state: GameState): Player =>
  state.players.find(player => player.id === state.duel?.bidderId) ?? activePlayer(state);

const finishAiTurn = (state: GameState, message: string): GameState => {
  const player = activePlayer(state);
  const otherMoves = (state.aiMoves ?? []).filter(move => move.playerId !== player.id);
  return { ...endTurnState(state), aiMoves: [...otherMoves, { playerId: player.id, playerName: player.name, message }] };
};

// Ends the turn of an AI player whose action was chosen elsewhere, once everything it left open is done.
export const finishAiAction = (state: GameState, message: string): GameState => {
  const finished = finishAction(state, 'advanced', Math.random);
  return finishAiTurn(finished.state, [message, ...finished.messages].filter(Boolean).join(' '));
};

// Plays the next step of an AI player by the same rules as a human's: a bid, a pass, or a turn.
// A turn that starts a duel goes on in later steps, once everyone has bid.
// standInLevel is how well to play for a person who has left. Without it, only AI players are played.
export const playAiStep = (state: GameState, random: Random = luck, standInLevel?: AiDifficulty): GameState => {
  const player = playerToMove(state);
  const difficulty = player.aiDifficulty ?? standInLevel;
  if (!difficulty || state.gameEnded) return state;

  if (isPickingStart(state)) {
    const reagents = chooseStart(state, difficulty, random);
    const { nextState } = applyPlayerAction(state, player.id, 'choose', { reagents });
    // The AI players come last and all pick at once.
    return isPickingStart(nextState) && activePlayer(nextState).aiDifficulty ? playAiStep(nextState, random) : nextState;
  }

  if (state.duel) {
    const bidAmount = chooseAiBid(state, difficulty, random);
    return bidAmount === null
      ? applyPlayerAction(state, player.id, 'passDuel').nextState
      : applyPlayerAction(state, player.id, 'bidInDuel', { bidAmount }).nextState;
  }

  // A person can leave in the middle of a turn, with choices still open.
  const { state: ready, messages } = finishAction(state, difficulty, random);
  if (turnIsDone(ready)) return finishAiTurn(ready, wonOwnDuel(ready) ? ready.lastDuel?.message ?? '' : messages.join(' '));

  let current = ready;
  // Haste gives another action in the same turn.
  do {
    const move = chooseAiAction(current, difficulty, random);
    const acted = applyPlayerAction(current, player.id, move.action, move.payload);
    if (move.action === 'recruitWizard') return acted.nextState;
    const finished = finishAction(acted.nextState, difficulty, random);
    current = finished.state;
    messages.push(acted.result.message, ...finished.messages);
  } while (current.bonusActions);

  return finishAiTurn(current, messages.filter(Boolean).join(' '));
};
