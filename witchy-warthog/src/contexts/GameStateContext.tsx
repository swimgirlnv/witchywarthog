import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { towerDeck, towersOnOffer } from '../cardLists/towers';
import { wizardDeck, wizardsOnOffer } from '../cardLists/wizards';
import { familiarDeck, familiarsOnOffer } from '../cardLists/familiars';
import { spellDeck, spellsOnOffer, allSpells } from '../cardLists/spells';
import { REAGENTS, REAGENT_LABELS, TRACK_MAX, noReagents, reagentBundle, type Reagent, type ReagentBundle } from '../cardLists/reagents';
import { resourceDeck } from '../cardLists/resources';
import { shuffleArray } from '../cardLists/shuffle';
import { shuffledDungeonDeck } from '../cardLists/dungeon';
import { achievementsPool, Achievement } from '../components/Achievements/achievementsData';
import type { AiDifficulty } from '../ai/difficulty';
import { subscribeToRoom } from '../services/gameRooms';
import { OnlineGame } from '../services/onlineGame';
import { checkBid, nextBidder, openDuel, passBid, placeBid, wonOwnDuel, type Duel, type DuelResult } from '../duel';
import { claimAchievements, IMPOSTORO_ID, impostoroGold } from '../scoring';

const SPELL_RESEARCH_COST = 5;
// Rulebook page 9.
const HAND_SIZE = 3;
const ACTIVE_ROOM_KEY = 'witchyWarthog.activeRoomCode';
const ACTIVE_UID_KEY = 'witchyWarthog.activeUid';
const SOLO_GAME_KEY = 'witchyWarthog.soloGame';
const SOLO_PLAYER_ID = 'solo-player';

interface Resources extends ReagentBundle {
  gold: number;
  mana: number;
}

export interface Spell {
  id: string;
  name: string;
  description: string;
  power: Power;
  manaCost: number;
  cost: ResourceOptions;
  isCast: boolean;
  image: string;
}

export interface Wizard {
  id: string;
  name: string;
  description: string;
  power: Power;
  image: string;
}

export interface Familiar {
  id: string;
  name: string;
  description: string;
  power: Power;
  cost: number;
  reagentCost: ResourceOptions;
  gather: ResourceOptions;
  image: string;
}

export interface Tower {
  id: string;
  name: string;
  description: string;
  power: Power;
  cost: number;
  reagentCost: ResourceOptions;
  image: string;
}

export type ResourceOptions = ReagentBundle;

export interface Power {
  id: string;
  name: string;
  description: string;
  image: string;
}

export interface ResourceCard {
  id: string;
  gather: ResourceOptions;
  increase: ResourceOptions;
}

export interface Player {
  id: string;
  name: string;
  resources: Resources;
  spells: Spell[];
  wizards: Wizard[];
  familiars: Familiar[];
  towers: Tower[];
  resourceCards: ResourceCard[];
  dungeonHits: number;
  dungeonTreasures: DungeonCard[];
  dungeonDrawnThisExpedition: DungeonCard[];
  achievements: Achievement[];
  reagentsConverted: number;
  goldEarnedThisTurn: number;
  towerBuiltOnTurns: number[];
  // Only set on computer players.
  aiDifficulty?: AiDifficulty;
}

export interface DungeonCard {
  id: string;
  type: 'monster' | 'treasure';
  description: string;
  image: string;
  value?: number;
}

// Set once a familiar has been paid for and the spell offer refreshed, until the player keeps a spell.
export interface PendingResearch {
  familiarName: string;
}

export interface AiMove {
  playerId: string;
  playerName: string;
  message: string;
}

export interface GameState {
  players: Player[];
  resources: Resources;
  resourceDeck: ResourceCard[];
  resourceDiscard: ResourceCard[];
  towerDeck: Tower[];
  towersOnOffer: Tower[];
  wizardDeck: Wizard[];
  wizardsOnOffer: Wizard[];
  familiarDeck: Familiar[];
  familiarsOnOffer: Familiar[];
  spellDeck: Spell[];
  spellsOnOffer: Spell[];
  dungeonDeck: DungeonCard[];
  achievementsPool: Achievement[];
  achievementsOnOffer: Achievement[];
  currentPlayerIndex: number;
  turnNumber: number;
  gameEnded: boolean;
  // Tells games apart when they are counted toward player stats. Games started before this existed do not have it.
  startedAt?: number;
  pendingResearch?: PendingResearch | null;
  // Set while players bid for a wizard.
  duel?: Duel | null;
  lastDuel?: DuelResult | null;
  // What the computer players did since the human's last turn, oldest first. Solo games only.
  aiMoves?: AiMove[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface InitializePlayer {
  uid: string;
  name: string;
  aiDifficulty?: AiDifficulty;
}

const EMPTY_BUNDLE = noReagents();
// Games saved before a reagent was added have no amount for it.
// The AI's look-ahead copies thousands of bundles a turn, so this has to stay a plain spread.
const cloneResourceBundle = (bundle: ResourceOptions): ResourceOptions => ({ ...EMPTY_BUNDLE, ...bundle });

const clonePlayer = (player: Player): Player => ({
  ...player,
  resources: { ...player.resources },
  spells: player.spells.map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost) })),
  wizards: [...player.wizards],
  familiars: player.familiars.map(familiar => ({ ...familiar, reagentCost: cloneResourceBundle(familiar.reagentCost), gather: cloneResourceBundle(familiar.gather) })),
  towers: player.towers.map(tower => ({ ...tower, reagentCost: cloneResourceBundle(tower.reagentCost) })),
  resourceCards: player.resourceCards.map(card => ({
    ...card,
    gather: cloneResourceBundle(card.gather),
    increase: cloneResourceBundle(card.increase),
  })),
  dungeonTreasures: [...player.dungeonTreasures],
  dungeonDrawnThisExpedition: [...player.dungeonDrawnThisExpedition],
  // Rooms started before these fields existed do not have them.
  achievements: [...(player.achievements ?? [])],
  reagentsConverted: player.reagentsConverted ?? 0,
  goldEarnedThisTurn: player.goldEarnedThisTurn ?? 0,
  towerBuiltOnTurns: [...(player.towerBuiltOnTurns ?? [])],
});

const cloneState = (state: GameState): GameState => ({
  ...state,
  players: state.players.map(clonePlayer),
  resources: { ...state.resources },
  resourceDeck: [...state.resourceDeck],
  resourceDiscard: [...state.resourceDiscard],
  towerDeck: state.towerDeck.map(tower => ({ ...tower, reagentCost: cloneResourceBundle(tower.reagentCost) })),
  towersOnOffer: state.towersOnOffer.map(tower => ({ ...tower, reagentCost: cloneResourceBundle(tower.reagentCost) })),
  wizardDeck: state.wizardDeck.map(wizard => ({ ...wizard })),
  wizardsOnOffer: state.wizardsOnOffer.map(wizard => ({ ...wizard })),
  familiarDeck: state.familiarDeck.map(familiar => ({ ...familiar, reagentCost: cloneResourceBundle(familiar.reagentCost), gather: cloneResourceBundle(familiar.gather) })),
  familiarsOnOffer: state.familiarsOnOffer.map(familiar => ({ ...familiar, reagentCost: cloneResourceBundle(familiar.reagentCost), gather: cloneResourceBundle(familiar.gather) })),
  spellDeck: state.spellDeck.map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost) })),
  spellsOnOffer: state.spellsOnOffer.map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost) })),
  dungeonDeck: [...state.dungeonDeck],
  achievementsPool: [...state.achievementsPool],
  achievementsOnOffer: [...state.achievementsOnOffer],
});

// Fills in what games saved by an older version lack, so that they can be finished.
export const upgradeGameState = (saved: GameState): GameState => cloneState({
  ...saved,
  resources: { ...lowestValues(), ...saved.resources },
  players: saved.players.map(player => ({ ...player, resources: { ...noReagents(), ...player.resources } })),
  resourceDeck: saved.resourceDeck ?? shuffleArray(resourceDeck),
  resourceDiscard: saved.resourceDiscard ?? [],
});

const getCarryLimit = (player: Player) => 10 + player.towers.length;

const canAffordReagentCost = (resources: Resources, cost: ResourceOptions) =>
  REAGENTS.every(reagent => resources[reagent] >= cost[reagent]);

const spendReagentCost = (resources: Resources, cost: ResourceOptions) => {
  REAGENTS.forEach(reagent => {
    resources[reagent] -= cost[reagent];
  });
};

const canCastSpell = (resources: Resources, spell: Spell) =>
  REAGENTS.every(reagent => resources[reagent] >= spell.cost[reagent]);

const gainGold = (player: Player, amount: number) => {
  player.resources.gold += amount;
  player.goldEarnedThisTurn += amount;
};

const castSpell = (player: Player, spellId: string) => {
  const spell = player.spells.find(candidate => candidate.id === spellId && !candidate.isCast);
  if (!spell || !canCastSpell(player.resources, spell)) {
    return false;
  }

  spendReagentCost(player.resources, spell.cost);
  spell.isCast = true;
  if (spell.id === IMPOSTORO_ID) gainGold(player, impostoroGold(player));
  return true;
};

const addReagentsWithLimit = (player: Player, bundle: ResourceOptions) => {
  let remainingSpace = getCarryLimit(player) - REAGENTS.reduce((sum, reagent) => sum + player.resources[reagent], 0);
  let gained = 0;
  let overflow = 0;

  REAGENTS.forEach(reagent => {
    const requested = bundle[reagent];
    if (requested <= 0) return;

    const added = Math.max(0, Math.min(requested, remainingSpace));
    player.resources[reagent] += added;
    gained += added;
    overflow += requested - added;
    remainingSpace -= added;
  });

  return { gained, overflow };
};

const addReagentsIgnoringLimit = (player: Player, bundle: ResourceOptions) => {
  REAGENTS.forEach(reagent => {
    player.resources[reagent] += bundle[reagent];
  });
};

const formatBundle = (bundle: ResourceOptions) => {
  const parts = REAGENTS
    .filter(reagent => bundle[reagent] > 0)
    .map(reagent => `${bundle[reagent]} ${REAGENT_LABELS[reagent]}`);
  return parts.length > 0 ? parts.join(', ') : 'nothing';
};

const countMatchingSchoolCards = (player: Player, schoolName: string) => {
  const allCards = [...player.wizards, ...player.towers, ...player.spells, ...player.familiars];
  return allCards.filter(card => card.power.name === schoolName).length;
};

// The played card goes to the discard pile and a new one is drawn (page 9). An empty deck is made from the discards.
const replaceGatherCard = (state: GameState, player: Player, played: ResourceCard) => {
  state.resourceDiscard.push(played);
  if (state.resourceDeck.length === 0) {
    state.resourceDeck = shuffleArray(state.resourceDiscard);
    state.resourceDiscard = [];
  }
  const drawn = state.resourceDeck.pop();
  player.resourceCards = player.resourceCards.flatMap(card => (card.id !== played.id ? [card] : drawn ? [drawn] : []));
};

const removeCardFromOffer = <T extends { id: string }>(offer: T[], deck: T[], selectedId: string) => {
  const nextOffer = offer.filter(card => card.id !== selectedId);
  const nextDeck = [...deck];

  if (nextDeck.length > 0) {
    const nextCard = nextDeck.pop();
    if (nextCard) nextOffer.push(nextCard);
  }

  return { nextOffer, nextDeck };
};

// Cards are drawn from the end of the array, so the old offer goes to the bottom of the deck.
const drawNewSpellOffer = (offer: Spell[], deck: Spell[]) => {
  const nextDeck = [...offer, ...deck];
  const nextOffer = nextDeck.splice(-4).reverse();
  return { nextOffer, nextDeck };
};

// A deck is depleted once its face-up cards are taken too.
export const isDeckDepleted = (state: GameState) =>
  state.wizardDeck.length + state.wizardsOnOffer.length === 0 ||
  state.towerDeck.length + state.towersOnOffer.length === 0 ||
  state.spellDeck.length + state.spellsOnOffer.length === 0 ||
  state.familiarDeck.length + state.familiarsOnOffer.length === 0;

const createPlayer = ({ uid, name, aiDifficulty }: InitializePlayer, resourceCards: ResourceCard[]): Player => ({
  id: uid,
  name,
  // Firestore rejects undefined values, so leave the field out for humans.
  ...(aiDifficulty ? { aiDifficulty } : {}),
  resources: { ...noReagents(), gold: 0, mana: 20 },
  spells: [],
  wizards: [],
  familiars: [],
  towers: [],
  resourceCards,
  dungeonHits: 0,
  dungeonTreasures: [],
  dungeonDrawnThisExpedition: [],
  achievements: [],
  reagentsConverted: 0,
  goldEarnedThisTurn: 0,
  towerBuiltOnTurns: [],
});

// Every reagent starts at the lowest value on its track (page 6).
const lowestValues = () => reagentBundle(() => 1);

const DEFAULT_PLAYERS: InitializePlayer[] = [{ uid: 'player1', name: 'Player 1' }];

export const buildInitialGameState = (players: InitializePlayer[]): GameState => {
  const seats = players.length > 0 ? players : DEFAULT_PLAYERS;
  const gatherCards = shuffleArray(resourceDeck);
  return {
    players: seats.map((seat, index) => createPlayer(seat, gatherCards.slice(index * HAND_SIZE, (index + 1) * HAND_SIZE))),
    resourceDeck: gatherCards.slice(seats.length * HAND_SIZE),
    resourceDiscard: [],
    resources: { ...lowestValues(), gold: 0, mana: 0 },
    towerDeck: shuffleArray(towerDeck.map(tower => ({ ...tower, reagentCost: cloneResourceBundle(tower.reagentCost) }))),
    towersOnOffer: shuffleArray(towersOnOffer.map(tower => ({ ...tower, reagentCost: cloneResourceBundle(tower.reagentCost) }))),
    wizardDeck: shuffleArray(wizardDeck.map(wizard => ({ ...wizard }))),
    wizardsOnOffer: shuffleArray(wizardsOnOffer.map(wizard => ({ ...wizard }))),
    familiarDeck: shuffleArray(familiarDeck.map(familiar => ({ ...familiar, reagentCost: cloneResourceBundle(familiar.reagentCost), gather: cloneResourceBundle(familiar.gather) }))),
    familiarsOnOffer: shuffleArray(familiarsOnOffer.map(familiar => ({ ...familiar, reagentCost: cloneResourceBundle(familiar.reagentCost), gather: cloneResourceBundle(familiar.gather) }))),
    spellDeck: shuffleArray(allSpells.slice(4).map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost), manaCost: SPELL_RESEARCH_COST }))),
    spellsOnOffer: shuffleArray(allSpells.slice(0, 4).map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost), manaCost: SPELL_RESEARCH_COST }))),
    dungeonDeck: shuffleArray(shuffledDungeonDeck as DungeonCard[]),
    achievementsPool: [...achievementsPool],
    achievementsOnOffer: shuffleArray(achievementsPool).slice(0, 4),
    currentPlayerIndex: 0,
    turnNumber: 1,
    gameEnded: false,
    startedAt: Date.now(),
    pendingResearch: null,
    duel: null,
    lastDuel: null,
  };
};

// The human takes a random seat, because the rulebook picks the start player at random (page 8).
export const buildSoloGameState = (humanName: string, opponents: { name: string; difficulty: AiDifficulty }[]): GameState => ({
  ...buildInitialGameState(shuffleArray([
    { uid: SOLO_PLAYER_ID, name: humanName },
    ...opponents.map(({ name, difficulty }, index) => ({ uid: `ai-${index + 1}`, name, aiDifficulty: difficulty })),
  ])),
  aiMoves: [],
});

export const isSoloGame = (state: GameState) => state.players.some(player => player.aiDifficulty);

const loadSoloGame = (): GameState | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(SOLO_GAME_KEY) ?? 'null');
    return saved && upgradeGameState(saved);
  } catch {
    return null;
  }
};

const defaultState = buildInitialGameState(DEFAULT_PLAYERS);

// Passes the bidding on. When nobody is left to outbid the leader, they pay and take the wizard. Mutates the given state.
const continueDuel = (state: GameState, current: Duel) => {
  const { duel, isOver } = nextBidder(current, state.players);
  state.duel = isOver ? null : duel;
  if (!isOver) return;

  const winner = state.players.find(player => player.id === duel.leaderId);
  const wizard = state.wizardsOnOffer.find(card => card.id === duel.wizardId);
  if (!winner || !wizard) return;
  winner.resources.mana -= duel.highestBid;
  winner.wizards.push(wizard);
  const { nextOffer, nextDeck } = removeCardFromOffer(state.wizardsOnOffer, state.wizardDeck, wizard.id);
  state.wizardsOnOffer = nextOffer;
  state.wizardDeck = nextDeck;

  // Achievements are claimed on your own turn (page 14), so a winner whose turn it isn't has to wait for theirs.
  const claimed = duel.leaderId === duel.starterId ? claimAchievements(state, winner) : [];
  const claimedMessage = claimed.length > 0 ? ` Achievement claimed: ${claimed.map(achievement => achievement.title).join(', ')}.` : '';
  state.lastDuel = {
    id: `${state.turnNumber}-${duel.starterId}-${wizard.id}`,
    starterId: duel.starterId,
    winnerId: winner.id,
    amount: duel.highestBid,
    turnNumber: state.turnNumber,
    message: `${winner.name} won ${wizard.name} for ${duel.highestBid} mana.${claimedMessage}`,
    wizard,
    duel,
  };
};

// Bids and passes come from whoever's turn it is to bid, not from the player whose turn it is.
const applyDuelAction = (nextState: GameState, player: Player, action: string, payload: any): ActionResult => {
  const { duel } = nextState;
  if (!duel) return { ok: false, message: 'That duel is already over.' };
  if (duel.bidderId !== player.id) return { ok: false, message: 'It is not your turn to bid.' };

  if (action === 'passDuel') {
    // Set when someone else reports that this player ran out of time, so that a late report can't undo a newer bid.
    if (payload.atBid !== undefined && payload.atBid !== duel.highestBid) return { ok: false, message: 'The bidding has moved on.' };
    continueDuel(nextState, passBid(duel));
    return { ok: true, message: nextState.duel ? 'You passed.' : nextState.lastDuel?.message ?? '' };
  }

  const amount = Number(payload.bidAmount);
  const problem = checkBid(nextState, player, amount);
  if (problem) return { ok: false, message: problem };
  continueDuel(nextState, placeBid(duel, amount));
  return { ok: true, message: nextState.duel ? `You bid ${amount} mana.` : nextState.lastDuel?.message ?? '' };
};

export const applyPlayerAction = (state: GameState, playerId: string, action: string, payload: any = {}) => {
  const nextState = cloneState(state);
  const playerIndex = nextState.players.findIndex(player => player.id === playerId);
  if (playerIndex === -1) {
    return { nextState: state, result: { ok: false, message: 'Player not found.' } as ActionResult };
  }

  if (action === 'bidInDuel' || action === 'passDuel') {
    const duelResult = applyDuelAction(nextState, nextState.players[playerIndex], action, payload);
    return { nextState: duelResult.ok ? nextState : state, result: duelResult };
  }

  if (nextState.players[nextState.currentPlayerIndex]?.id !== playerId) {
    return { nextState: state, result: { ok: false, message: 'It is not your turn.' } as ActionResult };
  }

  if (nextState.duel) {
    return { nextState: state, result: { ok: false, message: 'Finish the duel first.' } as ActionResult };
  }

  if (wonOwnDuel(nextState)) {
    return { nextState: state, result: { ok: false, message: 'You won the duel, so your turn is over.' } as ActionResult };
  }

  if (nextState.pendingResearch && action !== 'keepResearchedSpell') {
    return { nextState: state, result: { ok: false, message: 'Choose one of the new spells to keep first.' } as ActionResult };
  }

  const player = nextState.players[playerIndex];
  let result: ActionResult = { ok: false, message: 'That action could not be completed.' };
  let impostoroMessage = '';
  const castAndReport = (spellId: string) => {
    const goldBefore = player.resources.gold;
    const wasCast = castSpell(player, spellId);
    if (wasCast && spellId === IMPOSTORO_ID) {
      impostoroMessage = ` Impostoro paid ${player.resources.gold - goldBefore} gold for your largest school.`;
    }
    return wasCast;
  };

  switch (action) {
    case 'gatherResources': {
      const card = player.resourceCards.find(resourceCard => resourceCard.id === payload.cardId);
      if (!card) return { nextState: state, result: { ok: false, message: 'Choose a valid reagent card.' } };
      const { gained, overflow } = addReagentsWithLimit(player, card.gather);
      REAGENTS.forEach(reagent => {
        nextState.resources[reagent] = Math.min(TRACK_MAX, nextState.resources[reagent] + card.increase[reagent]);
      });
      replaceGatherCard(nextState, player, card);
      result = {
        ok: true,
        message: overflow > 0
          ? `Gathered ${gained} reagents. ${overflow} could not be stored.`
          : `Gathered ${gained} reagents and raised the market values shown on the card.`,
      };
      break;
    }
    case 'convertResourcesToMana': {
      const resource = payload.resource as Reagent;
      const quantity = Number(payload.quantity ?? 0);
      if (!REAGENTS.includes(resource) || quantity < 1) {
        return { nextState: state, result: { ok: false, message: 'Select a reagent and a valid quantity.' } };
      }
      if (player.resources[resource] < quantity) {
        return { nextState: state, result: { ok: false, message: `You only have ${player.resources[resource]} ${REAGENT_LABELS[resource]}.` } };
      }
      const currentTrackValue = nextState.resources[resource];
      const manaGained = currentTrackValue * quantity;
      player.resources[resource] -= quantity;
      player.resources.mana += manaGained;
      player.reagentsConverted += quantity;
      nextState.resources[resource] = Math.max(1, currentTrackValue - quantity);
      result = { ok: true, message: `Converted ${quantity} ${REAGENT_LABELS[resource]} into ${manaGained} mana.` };
      break;
    }
    case 'recruitWizard': {
      const wizard = nextState.wizardsOnOffer.find(card => card.id === payload.wizardId);
      const bidAmount = Number(payload.bidAmount ?? 0);
      if (!wizard) return { nextState: state, result: { ok: false, message: 'Choose a wizard to recruit.' } };
      const problem = checkBid(nextState, player, bidAmount);
      if (problem) return { nextState: state, result: { ok: false, message: problem } };
      continueDuel(nextState, openDuel(player.id, wizard.id, bidAmount));
      const message = nextState.duel ? `Started a duel for ${wizard.name} with ${bidAmount} mana.` : nextState.lastDuel?.message ?? '';
      return { nextState, result: { ok: true, message } };
    }
    case 'researchSpell': {
      const spell = nextState.spellsOnOffer.find(card => card.id === payload.spellId);
      const castNow = Boolean(payload.castNow);
      if (!spell) return { nextState: state, result: { ok: false, message: 'Choose a spell to research.' } };
      if (player.resources.mana < SPELL_RESEARCH_COST) {
        return { nextState: state, result: { ok: false, message: `Researching a spell costs ${SPELL_RESEARCH_COST} mana.` } };
      }
      player.resources.mana -= SPELL_RESEARCH_COST;
      const researchedSpell = { ...spell, isCast: false, cost: cloneResourceBundle(spell.cost), manaCost: SPELL_RESEARCH_COST };
      player.spells.push(researchedSpell);
      if (castNow) castAndReport(researchedSpell.id);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.spellsOnOffer, nextState.spellDeck, spell.id);
      nextState.spellsOnOffer = nextOffer;
      nextState.spellDeck = nextDeck;
      result = {
        ok: true,
        message: researchedSpell.isCast ? `Researched and cast ${spell.name}.` : `Researched ${spell.name}. It is ready to cast later.`,
      };
      break;
    }
    case 'createTower': {
      const tower = nextState.towersOnOffer.find(card => card.id === payload.towerId);
      const paymentMethod = payload.paymentMethod as 'gold' | 'reagents';
      if (!tower) return { nextState: state, result: { ok: false, message: 'Choose a tower to create.' } };
      if (paymentMethod === 'reagents') {
        if (!canAffordReagentCost(player.resources, tower.reagentCost)) {
          return { nextState: state, result: { ok: false, message: `You cannot afford ${tower.name} with reagents.` } };
        }
        spendReagentCost(player.resources, tower.reagentCost);
      } else {
        if (player.resources.gold < tower.cost) {
          return { nextState: state, result: { ok: false, message: `You need ${tower.cost} gold to create ${tower.name}.` } };
        }
        player.resources.gold -= tower.cost;
      }
      player.towers.push(tower);
      player.towerBuiltOnTurns.push(nextState.turnNumber);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.towersOnOffer, nextState.towerDeck, tower.id);
      nextState.towersOnOffer = nextOffer;
      nextState.towerDeck = nextDeck;
      result = {
        ok: true,
        message: paymentMethod === 'reagents'
          ? `Created ${tower.name} by spending ${formatBundle(tower.reagentCost)}.`
          : `Created ${tower.name} by spending ${tower.cost} gold.`,
      };
      break;
    }
    case 'summonFamiliar': {
      const familiar = nextState.familiarsOnOffer.find(card => card.id === payload.familiarId);
      const familiarAction = payload.action as string;
      const selectedSpellIds = Array.isArray(payload.spellIds) ? payload.spellIds : [];
      const familiarPaymentMethod = payload.paymentMethod as 'mana' | 'reagents' ?? 'mana';
      if (!familiar) return { nextState: state, result: { ok: false, message: 'Choose a familiar to summon.' } };
      if (familiarPaymentMethod === 'reagents') {
        if (!canAffordReagentCost(player.resources, familiar.reagentCost)) {
          return { nextState: state, result: { ok: false, message: `You cannot afford ${familiar.name} with reagents.` } };
        }
        spendReagentCost(player.resources, familiar.reagentCost);
      } else {
        if (player.resources.mana < familiar.cost) {
          return { nextState: state, result: { ok: false, message: `You need ${familiar.cost} mana to summon ${familiar.name}.` } };
        }
        player.resources.mana -= familiar.cost;
      }
      player.familiars.push(familiar);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.familiarsOnOffer, nextState.familiarDeck, familiar.id);
      nextState.familiarsOnOffer = nextOffer;
      nextState.familiarDeck = nextDeck;

      switch (familiarAction) {
        case 'scoreSchool': {
          const matchingCards = countMatchingSchoolCards(player, familiar.power.name);
          const goldEarned = matchingCards;
          gainGold(player, goldEarned);
          result = { ok: true, message: `${familiar.name} scored ${goldEarned} gold from ${matchingCards} ${familiar.power.name} cards.` };
          break;
        }
        case 'gatherResourcesAndCastSpells': {
          addReagentsIgnoringLimit(player, familiar.gather);
          const castCount = selectedSpellIds.reduce((count, candidateId) => (castAndReport(candidateId) ? count + 1 : count), 0);
          result = { ok: true, message: `${familiar.name} gathered ${formatBundle(familiar.gather)} and cast ${castCount} spell${castCount === 1 ? '' : 's'}.` };
          break;
        }
        case 'newResearch': {
          if (nextState.spellDeck.length + nextState.spellsOnOffer.length === 0) {
            return { nextState: state, result: { ok: false, message: 'There are no new spells left to research.' } };
          }
          const refreshed = drawNewSpellOffer(nextState.spellsOnOffer, nextState.spellDeck);
          nextState.spellsOnOffer = refreshed.nextOffer;
          nextState.spellDeck = refreshed.nextDeck;
          nextState.pendingResearch = { familiarName: familiar.name };
          result = { ok: true, message: `${familiar.name} revealed new spells. Choose one to keep.` };
          break;
        }
        case 'enterDungeon':
          player.dungeonHits = 0;
          player.dungeonDrawnThisExpedition = [];
          result = { ok: true, message: `${familiar.name} entered the dungeon.` };
          break;
        default:
          return { nextState: state, result: { ok: false, message: 'Choose a familiar action.' } };
      }
      break;
    }
    case 'keepResearchedSpell': {
      const pending = nextState.pendingResearch;
      if (!pending) return { nextState: state, result: { ok: false, message: 'There is no research to complete.' } };
      const spell = nextState.spellsOnOffer.find(card => card.id === payload.spellId);
      if (!spell) return { nextState: state, result: { ok: false, message: 'Choose a spell from the refreshed offer.' } };
      player.spells.push({ ...spell, isCast: false, cost: cloneResourceBundle(spell.cost), manaCost: SPELL_RESEARCH_COST });
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.spellsOnOffer, nextState.spellDeck, spell.id);
      nextState.spellsOnOffer = nextOffer;
      nextState.spellDeck = nextDeck;
      nextState.pendingResearch = null;
      result = { ok: true, message: `${pending.familiarName} discovered ${spell.name} for free.` };
      break;
    }
    default:
      return { nextState: state, result: { ok: false, message: 'Unknown action.' } };
  }

  const claimed = claimAchievements(nextState, player);
  const claimedMessage = claimed.length > 0 ? ` Achievement claimed: ${claimed.map(achievement => achievement.title).join(', ')}.` : '';
  result = { ...result, message: `${result.message}${impostoroMessage}${claimedMessage}` };
  return { nextState, result };
};

export const drawDungeonCardState = (state: GameState, playerId: string) => {
  const nextState = cloneState(state);
  const playerIndex = nextState.players.findIndex(player => player.id === playerId);
  if (playerIndex === -1 || nextState.players[nextState.currentPlayerIndex]?.id !== playerId || nextState.dungeonDeck.length === 0) {
    return { nextState: state, drawnCard: null };
  }

  const player = nextState.players[playerIndex];
  const card = nextState.dungeonDeck.pop();
  if (!card) return { nextState: state, drawnCard: null };

  player.dungeonDrawnThisExpedition.push(card);

  if (card.type === 'monster') {
    player.dungeonHits += 1;
    if (player.dungeonHits >= 2) {
      nextState.dungeonDeck = shuffleArray([...nextState.dungeonDeck, ...player.dungeonDrawnThisExpedition]);
      player.dungeonHits = 0;
      player.dungeonDrawnThisExpedition = [];
      return { nextState, drawnCard: null };
    }
  }

  return { nextState, drawnCard: card };
};

export const endDungeonExpeditionState = (state: GameState, playerId: string) => {
  const nextState = cloneState(state);
  const playerIndex = nextState.players.findIndex(player => player.id === playerId);
  if (playerIndex === -1 || nextState.players[nextState.currentPlayerIndex]?.id !== playerId) return state;

  const player = nextState.players[playerIndex];
  const treasures = player.dungeonDrawnThisExpedition.filter(card => card.type === 'treasure');
  const monsters = player.dungeonDrawnThisExpedition.filter(card => card.type === 'monster');
  const goldEarned = treasures.reduce((sum, card) => sum + (card.value ?? 0), 0);

  gainGold(player, goldEarned);
  player.dungeonTreasures.push(...treasures);
  player.dungeonHits = 0;
  player.dungeonDrawnThisExpedition = [];
  nextState.dungeonDeck = shuffleArray([...nextState.dungeonDeck, ...monsters]);
  claimAchievements(nextState, player);
  return nextState;
};

export const endTurnState = (state: GameState): GameState => {
  if (state.pendingResearch || state.duel) return state;
  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  const nextTurnNumber = nextPlayerIndex === 0 ? state.turnNumber + 1 : state.turnNumber;
  const nextState = cloneState(state);
  nextState.players.forEach(player => { player.goldEarnedThisTurn = 0; });
  return {
    ...nextState,
    currentPlayerIndex: nextPlayerIndex,
    turnNumber: nextTurnNumber,
    // Finish the round first, so that every player gets the same number of turns.
    gameEnded: state.gameEnded || (nextPlayerIndex === 0 && isDeckDepleted(state)),
  };
};

// 'gone' means the room was deleted, or this player is signed out or not in it.
export type RoomStatus = 'loading' | 'live' | 'reconnecting' | 'gone';

const GameStateContext = createContext<{
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  takeTurn: (playerId: string, action: string, payload?: any) => Promise<ActionResult>;
  drawDungeonCard: (playerId: string) => Promise<DungeonCard | null>;
  endDungeonExpedition: (playerId: string) => Promise<void>;
  endTurn: () => Promise<void>;
  initializeGame: (players: InitializePlayer[]) => GameState;
  startSoloGame: (humanName: string, opponents: { name: string; difficulty: AiDifficulty }[]) => void;
  attachToRoom: (roomCode: string, viewerUid: string) => void;
  leaveRoom: () => void;
  activeRoomCode: string | null;
  viewerPlayerId: string | null;
  isMyTurn: boolean;
  roomStatus: RoomStatus;
  // Some of this player's moves have not reached the server yet.
  hasUnsavedMoves: boolean;
  // Goes up each time the server turned down a move and the board went back to the real state.
  refusedMoves: number;
}>({
  gameState: defaultState,
  setGameState: () => {},
  takeTurn: async () => ({ ok: false, message: 'Action unavailable.' }),
  drawDungeonCard: async () => null,
  endDungeonExpedition: async () => {},
  endTurn: async () => {},
  initializeGame: () => defaultState,
  startSoloGame: () => {},
  attachToRoom: () => {},
  leaveRoom: () => {},
  activeRoomCode: null,
  viewerPlayerId: null,
  isMyTurn: true,
  roomStatus: 'loading',
  hasUnsavedMoves: false,
  refusedMoves: 0,
});

export const useGameState = () => useContext(GameStateContext);

export const GameStateProvider = ({ children }: { children: ReactNode }) => {
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() => localStorage.getItem(ACTIVE_ROOM_KEY));
  const [gameState, setRenderedState] = useState<GameState>(() => (activeRoomCode ? null : loadSoloGame()) ?? defaultState);
  // Always the newest state, so a local move can return its result without waiting for a render.
  const latestState = useRef(gameState);
  const [viewerUid, setViewerUid] = useState<string | null>(() => localStorage.getItem(ACTIVE_UID_KEY));

  const setGameState = useCallback((update: React.SetStateAction<GameState>) => {
    latestState.current = typeof update === 'function' ? update(latestState.current) : update;
    setRenderedState(latestState.current);
  }, []);

  // Saved between turns only, so reloading the page mid-turn restarts that turn.
  useEffect(() => {
    if (activeRoomCode || !isSoloGame(latestState.current)) return;
    localStorage.setItem(SOLO_GAME_KEY, JSON.stringify(latestState.current));
  }, [activeRoomCode, gameState.currentPlayerIndex, gameState.turnNumber, gameState.gameEnded]);

  const onlineGame = useRef<OnlineGame | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('loading');
  const [hasUnsavedMoves, setHasUnsavedMoves] = useState(false);
  const [refusedMoves, setRefusedMoves] = useState(0);

  useEffect(() => {
    if (!activeRoomCode) return;
    setRoomStatus('loading');
    setHasUnsavedMoves(false);
    let isLoaded = false;
    const game = new OnlineGame({
      code: activeRoomCode,
      upgrade: upgradeGameState,
      onState: setGameState,
      onUnsaved: setHasUnsavedMoves,
      onRefused: () => setRefusedMoves(count => count + 1),
    });
    onlineGame.current = game;
    const unsubscribe = subscribeToRoom(activeRoomCode, {
      onRoom: room => {
        if (!room.gameState) return;
        game.receive(room);
        isLoaded = true;
        setRoomStatus(status => (status === 'reconnecting' ? status : 'live'));
      },
      onClosed: () => {
        isLoaded = false;
        setRoomStatus('gone');
      },
      onConnection: connected => {
        if (isLoaded) setRoomStatus(connected ? 'live' : 'reconnecting');
      },
    });
    return () => {
      unsubscribe();
      game.stop();
      onlineGame.current = null;
    };
  }, [activeRoomCode, setGameState]);

  const attachToRoom = useCallback((roomCode: string, nextViewerUid: string) => {
    setActiveRoomCode(roomCode);
    setViewerUid(nextViewerUid);
    localStorage.setItem(ACTIVE_ROOM_KEY, roomCode);
    localStorage.setItem(ACTIVE_UID_KEY, nextViewerUid);
    localStorage.removeItem(SOLO_GAME_KEY);
  }, []);

  const leaveRoom = useCallback(() => {
    setActiveRoomCode(null);
    setViewerUid(null);
    localStorage.removeItem(ACTIVE_ROOM_KEY);
    localStorage.removeItem(ACTIVE_UID_KEY);
  }, []);

  const initializeGame = (players: InitializePlayer[]) => {
    const state = buildInitialGameState(players);
    setGameState(state);
    return state;
  };

  const startSoloGame = (humanName: string, opponents: { name: string; difficulty: AiDifficulty }[]) => {
    leaveRoom();
    setViewerUid(SOLO_PLAYER_ID);
    localStorage.setItem(ACTIVE_UID_KEY, SOLO_PLAYER_ID);
    const state = buildSoloGameState(humanName, opponents);
    setGameState(state);
    localStorage.setItem(SOLO_GAME_KEY, JSON.stringify(state));
  };

  const viewerPlayerId = useMemo(
    () => gameState.players.find(player => player.id === viewerUid)?.id ?? null,
    [gameState.players, viewerUid],
  );
  const isMyTurn = viewerPlayerId ? gameState.players[gameState.currentPlayerIndex]?.id === viewerPlayerId : true;

  const change = async <T,>(update: (state: GameState) => { nextState: GameState; result: T }): Promise<T> => {
    if (activeRoomCode) {
      if (!onlineGame.current) throw new Error('The game has not loaded yet.');
      return onlineGame.current.act(update);
    }
    const { nextState, result } = update(latestState.current);
    setGameState(nextState);
    return result;
  };

  const takeTurn = async (playerId: string, action: string, payload: any = {}) => {
    const update = (state: GameState) => applyPlayerAction(state, playerId, action, payload);
    if (activeRoomCode && playerId !== viewerPlayerId) {
      await onlineGame.current?.actForOther(update);
      return { ok: true, message: '' };
    }
    return change(update);
  };

  const drawDungeonCard = (playerId: string) => change(state => {
    const { nextState, drawnCard } = drawDungeonCardState(state, playerId);
    return { nextState, result: drawnCard };
  });

  const endDungeonExpedition = (playerId: string) =>
    change(state => ({ nextState: endDungeonExpeditionState(state, playerId), result: undefined }));

  const endTurn = () => {
    const endingPlayerId = latestState.current.players[latestState.current.currentPlayerIndex]?.id;
    return change(state => ({
      // If this is worked out again on a newer state, it must not end someone else's turn.
      nextState: state.players[state.currentPlayerIndex]?.id === endingPlayerId ? endTurnState(state) : state,
      result: undefined,
    }));
  };

  return (
    <GameStateContext.Provider
      value={{
        gameState,
        setGameState,
        takeTurn,
        drawDungeonCard,
        endDungeonExpedition,
        endTurn,
        initializeGame,
        startSoloGame,
        attachToRoom,
        leaveRoom,
        activeRoomCode,
        viewerPlayerId,
        isMyTurn,
        roomStatus,
        hasUnsavedMoves,
        refusedMoves,
      }}
    >
      {children}
    </GameStateContext.Provider>
  );
};
