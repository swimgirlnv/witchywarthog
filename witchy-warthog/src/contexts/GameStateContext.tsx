import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { callName, markSharedNames } from '../names';
import { challengeOf, withDailyLuck } from '../daily';
import { withSeed } from '../random';
import { dealTowers } from '../cardLists/towers';
import { dealWizards } from '../cardLists/wizards';
import { allFamiliars } from '../cardLists/familiars';
import { allSpells, isStarred, SPELL_RESEARCH_COST } from '../cardLists/spells';
import { REAGENTS, REAGENT_LABELS, TRACK_MAX, noReagents, reagentBundle, type Reagent, type ReagentBundle } from '../cardLists/reagents';
import { resourceDeck } from '../cardLists/resources';
import { shuffleArray } from '../cardLists/shuffle';
import { dungeonCards, TRAP_HITS } from '../cardLists/dungeon';
import { achievementsPool, Achievement } from '../components/Achievements/achievementsData';
import type { AiDifficulty } from '../ai/difficulty';
import { subscribeToRoom, type GameRoom } from '../services/gameRooms';
import { OnlineGame } from '../services/onlineGame';
import { checkBid, nextBidder, openDuel, passBid, placeBid, wonOwnDuel, type Duel, type DuelResult } from '../duel';
import { noteDecision, noteState } from '../replay/recorder';
import { GIFT_MANA, GIFT_REAGENTS, QUEEN_ID, TEAM_ROUNDS, actionsPerTurn, areTeammates, canGive, cleanGift, giftSize, isQueen, isTeamGame, moodOf, type Gift, type QueenMood } from '../team';
import { QUEEN } from '../ai/characters';
import { claimAchievements } from '../scoring';
import { DUEL_PRIZE_GOLD, FAMILIAR_GIFT_GOLD, MANY_MEDALS, QUICK_START_MANA, SHORT_GAME_ROUNDS, hasRule, isQuick, quickRounds, strikeMarket, type HouseRuleId } from '../houseRules';
import { dealSecretQuests } from '../secretQuests';
import { noteBid, noteDefeat, noteRun, noteTrade, noteTurnEnd, type Feats } from '../recap';
import {
  bestTake, canDelve, canPay, dungeonGold, dungeonIsOpen, familiarPrice, gainGold, gatherLimit, hasCast, hitsToDefeat, isFinalRound,
  onFamiliarSummoned, onTowerBuilt, onWizardRecruited, payReagents, reagentTotal, removeCardFromOffer, researchCost,
  shownReagents, storageLimit, towerPrice, wizardReagents,
} from '../rules';
import {
  FAMILIAR_POWERS, answerPrompt, applyFamiliarPower, askForStart, castSpell, divineDungeon, familiarPowerIsOpen, isInDungeon,
  keepTreasures, leaveDungeon, replaceGatherCard, settlePrompts, type FamiliarPowerId, type Prompt,
} from '../spellEffects';

// Rulebook page 9.
const HAND_SIZE = 3;
const ENERGIZE_BONUS = 3;
const ACTIVE_ROOM_KEY = 'witchyWarthog.activeRoomCode';
const ACTIVE_UID_KEY = 'witchyWarthog.activeUid';
// Games on this computer. A daily challenge, the story and holidays have their own places, so that they don't replace the player's solo game.
const LOCAL_GAME_KEYS = { solo: 'witchyWarthog.soloGame', daily: 'witchyWarthog.dailyGame', story: 'witchyWarthog.storyGame', holiday: 'witchyWarthog.holidayGame' };
type LocalGameKind = keyof typeof LOCAL_GAME_KEYS;
// Which of them was on the board last.
const LOCAL_KIND_KEY = 'witchyWarthog.localGame';
// An unfinished online game that this player left for another one, so that they can go back.
const LEFT_ROOM_KEY = 'witchyWarthog.leftRoom';
// The guided first game. Kept apart, so that it never replaces a real solo game, and only until the tab is closed.
const FIRST_GAME_KEY = 'witchyWarthog.firstGame';
const FIRST_GAME_DONE_KEY = 'witchyWarthog.firstGameDone';
export const SOLO_PLAYER_ID = 'solo-player';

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
  // What the spell does. Spells with the same effect share it, such as Flame Bolt and Disintegrate.
  effect: string;
  // Page 14: an ongoing spell works for the rest of the game, the others do one thing when they are cast.
  duration: 'ongoing' | 'once';
  // The gold it brought in when it was cast.
  goldGained?: number;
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
  // The kingdom, or the character for an AI rival. Show players with callName or fullName instead.
  name: string;
  // A person's own name, from their profile. Games started before this existed don't have it.
  displayName?: string;
  // Set when someone else in the game has the same name.
  sharesName?: true;
  resources: Resources;
  spells: Spell[];
  wizards: Wizard[];
  familiars: Familiar[];
  towers: Tower[];
  resourceCards: ResourceCard[];
  dungeonHits: number;
  dungeonTreasures: DungeonCard[];
  dungeonDrawnThisExpedition: DungeonCard[];
  // The card that ended a trip into the dungeon this turn.
  beatenBy?: DungeonCard;
  achievements: Achievement[];
  reagentsConverted: number;
  goldEarnedThisTurn: number;
  towerBuiltOnTurns: number[];
  // Monsters kept with Control Undead.
  undead?: DungeonCard[];
  // Set by Obscure until this player next tries to enter the dungeon.
  obscured?: boolean;
  // Records for the recap at the end. Games started before these existed fill them in from then on.
  feats?: Feats;
  // The id of a goal in secretQuests.ts, in games with that house rule. Never show it to anyone else before the game is over.
  secretQuest?: string;
  // How many hits end a trip into the dungeon, when it isn't the usual 2.
  hitsAllowed?: number;
  // Only set on computer players.
  aiDifficulty?: AiDifficulty;
}

export type MonsterKind = 'Goblinoid' | 'Undead' | 'Giant' | 'Dungeon Denizen';

export interface DungeonCard {
  id: string;
  // A treasure is worth gold. An item only counts for having the most items at the end.
  type: 'monster' | 'treasure' | 'item' | 'trap';
  description: string;
  image: string;
  value?: number;
  monsterKind?: MonsterKind;
  // How many hits the card gave the last time it was drawn.
  hits?: number;
  // The gold that a Block spell gave for it the last time it was drawn. Like treasure, it is only yours once you get out.
  bounty?: number;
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
  // Set with gameEnded when the players stopped before a deck ran out. Such a game has no winner and doesn't count.
  endedEarly?: boolean;
  // Solo games only. An online game keeps this in its room, because it isn't a move.
  isPaused?: boolean;
  // The guided game for new players, see firstGame/firstGame.ts. It doesn't count toward player stats.
  isFirstGame?: true;
  // A solo game that shows the next step and why. See learning.ts.
  isLearning?: true;
  // Set in a daily challenge, with the player whose score it is. See daily.ts.
  daily?: { day: string; uid: string };
  // Twists on the printed rules, see houseRules.ts. Missing in a normal game.
  houseRules?: HouseRuleId[];
  // The last round, in a game that doesn't wait for a deck to run out.
  roundLimit?: number;
  // The id of the chapter in campaign.ts. Only set on games of the story.
  campaign?: string;
  // The id of the holiday in holidays.ts. Only set on its challenge.
  holiday?: string;
  // Tells games apart when they are counted toward player stats. Games started before this existed do not have it.
  startedAt?: number;
  // Played without the harmful spells.
  friendly?: boolean;
  // Set when everyone plays together against Queen Glitterhoof. See team.ts.
  queen?: QueenMood;
  // Whether the active player has given a teammate something this turn.
  hasGiven?: boolean;
  // What teammates have been given and haven't had a turn with yet.
  gifts?: Gift[];
  pendingResearch?: PendingResearch | null;
  // Choices that the active player still has to make. The last one comes first.
  prompts?: Prompt[];
  // Set once the active player has used their one action, so that a reload doesn't give them another.
  hasActed?: boolean;
  // Extra actions this turn, from Haste.
  bonusActions?: number;
  // Set while players bid for a wizard.
  duel?: Duel | null;
  lastDuel?: DuelResult | null;
  // The last turn of each computer player, oldest first. In online games, the turns that were played for people who were away.
  aiMoves?: AiMove[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface InitializePlayer {
  uid: string;
  name: string;
  displayName?: string;
  sharesName?: true;
  aiDifficulty?: AiDifficulty;
}

// What the players choose about the rules before a game.
export interface GameOptions {
  // Leaves the harmful spells out of the deck.
  friendly?: boolean;
  houseRules?: HouseRuleId[];
  // The game ends after this round, if no deck runs out first.
  roundLimit?: number;
  // Online games only: everyone plays together against Queen Glitterhoof, who is in this mood.
  queen?: QueenMood;
  // Solo games only: the chapter of the story, and what the AI rivals start with on top of the usual.
  campaign?: string;
  // Solo games only: the holiday whose challenge it is.
  holiday?: string;
  headStart?: { mana?: number; gold?: number };
  // The mana that the person starts with on top of the usual.
  gift?: number;
  // Solo games only: shows the next step and why.
  learning?: boolean;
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
  familiars: player.familiars.map(familiar => ({ ...familiar, gather: cloneResourceBundle(familiar.gather) })),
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
  familiarDeck: state.familiarDeck.map(familiar => ({ ...familiar, gather: cloneResourceBundle(familiar.gather) })),
  familiarsOnOffer: state.familiarsOnOffer.map(familiar => ({ ...familiar, gather: cloneResourceBundle(familiar.gather) })),
  spellDeck: state.spellDeck.map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost) })),
  spellsOnOffer: state.spellsOnOffer.map(spell => ({ ...spell, cost: cloneResourceBundle(spell.cost) })),
  dungeonDeck: [...state.dungeonDeck],
  achievementsPool: [...state.achievementsPool],
  achievementsOnOffer: [...state.achievementsOnOffer],
});

// The homemade spells that turned out to match a printed one. The rest are scored by their id, see scoring.ts.
const OLD_SPELLS: Record<string, string> = { spell1: 'pulsingTowers', spell2: 'undying', spell3: 'wandTax' };
const upgradeSpells = (spells: Spell[]): Spell[] =>
  spells.map(spell => (spell.effect ? spell : { ...spell, effect: OLD_SPELLS[spell.id] ?? '', duration: 'ongoing' as const }));

// Fills in what games saved by an older version lack, so that they can be finished.
export const upgradeGameState = (saved: GameState): GameState => cloneState({
  ...saved,
  resources: { ...lowestValues(), ...saved.resources },
  players: saved.players.map(player => ({
    ...player, resources: { ...noReagents(), ...player.resources }, spells: upgradeSpells(player.spells),
  })),
  spellDeck: upgradeSpells(saved.spellDeck),
  spellsOnOffer: upgradeSpells(saved.spellsOnOffer),
  resourceDeck: saved.resourceDeck ?? shuffleArray(resourceDeck),
  resourceDiscard: saved.resourceDiscard ?? [],
});

const formatBundle = (bundle: ResourceOptions) => {
  const parts = REAGENTS
    .filter(reagent => bundle[reagent] > 0)
    .map(reagent => `${bundle[reagent]} ${REAGENT_LABELS[reagent]}`);
  return parts.length > 0 ? parts.join(', ') : 'nothing';
};

const createPlayer = ({ uid, name, displayName, sharesName, aiDifficulty }: InitializePlayer, resourceCards: ResourceCard[]): Player => ({
  id: uid,
  name,
  // Firestore rejects undefined values, so leave out what a player doesn't have.
  ...(displayName ? { displayName } : {}),
  ...(sharesName ? { sharesName } : {}),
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

// Pages 6 and 7: with fewer players, some wizards, towers and familiars are left out.
const deckRules = (playerCount: number) => {
  if (playerCount <= 2) return { wizardsPerSchool: 2, towerCosts: [2, 3], familiarCosts: [10, 15, 20] };
  if (playerCount === 3) return { wizardsPerSchool: 3, towerCosts: [1, 2, 3], familiarCosts: [5, 10, 15, 20] };
  return { wizardsPerSchool: 4, towerCosts: [1, 2, 3, 4], familiarCosts: [5, 10, 15, 20, 25] };
};

// The cheapest cards come first, in random order within each price. Cards are drawn from the end of the array.
const stackByCost = <T extends { cost: number }>(cards: T[], costs: number[]): T[] =>
  [...costs].reverse().flatMap(cost => shuffleArray(cards.filter(card => card.cost === cost)));

const keepPerSchool = (wizards: Wizard[], perSchool: number) => {
  const kept: Record<string, number> = {};
  return wizards.filter(({ power }) => {
    kept[power.name] = (kept[power.name] ?? 0) + 1;
    return kept[power.name] <= perSchool;
  });
};

const dealOffer = <T,>(deck: T[], size: number) => ({ deck: deck.slice(0, -size), offer: deck.slice(-size).reverse() });

const lastRound = (players: InitializePlayer[], houseRules: HouseRuleId[], queen?: QueenMood) => {
  if (isQuick(houseRules)) {
    const aiPlayers = players.filter(player => player.aiDifficulty).length;
    return quickRounds(players.length - aiPlayers, aiPlayers);
  }
  if (houseRules.includes('shortGame')) return SHORT_GAME_ROUNDS;
  return queen ? TEAM_ROUNDS : undefined;
};

export const buildInitialGameState = (
  players: InitializePlayer[],
  { friendly, houseRules = [], queen, roundLimit = lastRound(players, houseRules, queen) }: GameOptions = {},
): GameState => {
  const mood = moodOf(queen);
  const seats = markSharedNames([
    ...(players.length > 0 ? players : DEFAULT_PLAYERS),
    ...(mood ? [{ uid: QUEEN_ID, name: QUEEN.name, aiDifficulty: mood.difficulty }] : []),
  ]);
  const gatherCards = shuffleArray(resourceDeck);
  const { wizardsPerSchool, towerCosts, familiarCosts } = deckRules(seats.length);
  const towers = dealOffer(stackByCost(dealTowers(), towerCosts), 1);
  const wizards = dealOffer(shuffleArray(keepPerSchool(shuffleArray(dealWizards()), wizardsPerSchool)), 2);
  const familiars = dealOffer(stackByCost(allFamiliars, familiarCosts), 2);
  const spells = dealOffer(shuffleArray(friendly ? allSpells.filter(spell => !isStarred(spell)) : allSpells), 4);
  const isCursed = houseRules.includes('cursedDungeon');
  const state = cloneState({
    players: seats.map((seat, index) => ({
      ...createPlayer(seat, gatherCards.slice(index * HAND_SIZE, (index + 1) * HAND_SIZE)),
      ...(isCursed ? { hitsAllowed: 1 } : {}),
    })),
    resourceDeck: gatherCards.slice(seats.length * HAND_SIZE),
    resourceDiscard: [],
    resources: { ...lowestValues(), gold: 0, mana: 0 },
    towerDeck: towers.deck,
    towersOnOffer: towers.offer,
    wizardDeck: wizards.deck,
    wizardsOnOffer: wizards.offer,
    familiarDeck: familiars.deck,
    familiarsOnOffer: familiars.offer,
    spellDeck: spells.deck,
    spellsOnOffer: spells.offer,
    dungeonDeck: shuffleArray(isCursed ? dungeonCards.map(card => (card.value ? { ...card, value: 2 * card.value } : card)) : dungeonCards),
    achievementsPool: [...achievementsPool],
    achievementsOnOffer: shuffleArray(achievementsPool).slice(0, houseRules.includes('manyMedals') ? MANY_MEDALS : 4),
    currentPlayerIndex: 0,
    turnNumber: 1,
    gameEnded: false,
    startedAt: Date.now(),
    // Firestore rejects undefined values.
    ...(friendly ? { friendly } : {}),
    ...(houseRules.length > 0 ? { houseRules } : {}),
    ...(roundLimit ? { roundLimit } : {}),
    ...(mood ? { queen: mood.id, hasGiven: false, gifts: [], aiMoves: [] } : {}),
    pendingResearch: null,
    prompts: [],
    hasActed: false,
    bonusActions: 0,
    duel: null,
    lastDuel: null,
  });
  const headStart = mood?.headStart[players.length] ?? 0;
  if (mood) {
    state.players.forEach(player => { player.resources.mana += isQueen(player) ? Math.max(0, -headStart) : Math.max(0, headStart); });
  }
  if (hasRule(state, 'richHarvest') || isQuick(houseRules)) {
    state.players.forEach(player => REAGENTS.forEach(reagent => { player.resources[reagent] += 1; }));
  }
  if (isQuick(houseRules)) state.players.forEach(player => { player.resources.mana += QUICK_START_MANA; });
  if (hasRule(state, 'secretQuests')) dealSecretQuests(state);
  strikeMarket(state);
  return state;
};

// The human takes a random seat, because the rulebook picks the start player at random (page 8).
export const buildSoloGameState = (kingdom: string, opponents: { name: string; difficulty: AiDifficulty }[], displayName?: string, options: GameOptions = {}): GameState => {
  const state = buildInitialGameState(shuffleArray([
    { uid: SOLO_PLAYER_ID, name: kingdom, displayName },
    ...opponents.map(({ name, difficulty }, index) => ({ uid: `ai-${index + 1}`, name, aiDifficulty: difficulty })),
  ]), options);
  const { campaign, holiday, headStart, gift = 0, learning } = options;
  state.players.forEach(({ aiDifficulty, resources }) => {
    resources.mana += aiDifficulty ? headStart?.mana ?? 0 : gift;
    resources.gold += aiDifficulty ? headStart?.gold ?? 0 : 0;
  });
  return { ...askForStart(state), ...(campaign ? { campaign } : {}), ...(holiday ? { holiday } : {}), ...(learning ? { isLearning: true as const } : {}), aiMoves: [] };
};

// The same for everyone on that day, except for the player's own name.
export const buildDailyGameState = (day: string, uid: string, displayName?: string): GameState => {
  const { kingdom, rivals, difficulty } = challengeOf(day);
  const state = withSeed(`cards ${day}`, () =>
    buildSoloGameState(kingdom, rivals.map(({ name }) => ({ name, difficulty })), displayName));
  return { ...state, daily: { day, uid } };
};

export const isSoloGame = (state: GameState) => !isTeamGame(state) && state.players.some(player => player.aiDifficulty);

export const endEarly = (state: GameState): GameState => ({ ...state, gameEnded: true, endedEarly: true, isPaused: false });

export interface LeftRoom {
  code: string;
  uid: string;
}

export const loadLeftRoom = (): LeftRoom | null => {
  try {
    return JSON.parse(localStorage.getItem(LEFT_ROOM_KEY) ?? 'null');
  } catch {
    return null;
  }
};

const loadLocalGame = (kind: LocalGameKind): GameState | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_GAME_KEYS[kind]) ?? 'null');
    return saved && upgradeGameState(saved);
  } catch {
    return null;
  }
};

export const loadSoloGame = () => loadLocalGame('solo');
export const loadDailyGame = () => loadLocalGame('daily');
export const loadStoryGame = () => loadLocalGame('story');
export const loadHolidayGame = () => loadLocalGame('holiday');
const loadLastLocalGame = () => {
  const kind = localStorage.getItem(LOCAL_KIND_KEY) ?? '';
  return loadLocalGame(kind in LOCAL_GAME_KEYS ? kind as LocalGameKind : 'solo');
};

const loadFirstGame = (): GameState | null => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(FIRST_GAME_KEY) ?? 'null');
    return saved && upgradeGameState(saved);
  } catch {
    return null;
  }
};

export const hasPlayedFirstGame = () => localStorage.getItem(FIRST_GAME_DONE_KEY) !== null;

// Saves a game against AI players in this browser.
const saveLocalGame = (state: GameState) => {
  if (state.isFirstGame) {
    sessionStorage.setItem(FIRST_GAME_KEY, JSON.stringify(state));
    if (state.gameEnded && !state.endedEarly) localStorage.setItem(FIRST_GAME_DONE_KEY, 'yes');
    return;
  }
  sessionStorage.removeItem(FIRST_GAME_KEY);
  const kind: LocalGameKind = state.daily ? 'daily' : state.campaign ? 'story' : state.holiday ? 'holiday' : 'solo';
  localStorage.setItem(LOCAL_GAME_KEYS[kind], JSON.stringify(state));
  localStorage.setItem(LOCAL_KIND_KEY, kind);
};

const defaultState = askForStart(buildInitialGameState(DEFAULT_PLAYERS));

const claimedText = (claimed: Achievement[]) =>
  (claimed.length > 0 ? ` Achievement claimed: ${claimed.map(({ title }) => title).join(', ')}.` : '');

// Passes the bidding on. When nobody is left to outbid the leader, they pay and take the wizard. Mutates the given state.
const continueDuel = (state: GameState, current: Duel) => {
  const { duel, isOver } = nextBidder(current, state.players, (one, other) => areTeammates(state, one, other));
  state.duel = isOver ? null : duel;
  if (!isOver) return;

  const winner = state.players.find(player => player.id === duel.leaderId);
  const wizard = state.wizardsOnOffer.find(card => card.id === duel.wizardId);
  if (!winner || !wizard) return;
  winner.resources.mana -= duel.highestBid;
  winner.wizards.push(wizard);
  noteBid(winner, wizard, duel.highestBid, Object.keys(duel.bids).length - 1);
  onWizardRecruited(state);
  const prize = hasRule(state, 'duelPrize') ? DUEL_PRIZE_GOLD : 0;
  if (prize > 0) gainGold(winner, prize);
  const { nextOffer, nextDeck } = removeCardFromOffer(state.wizardsOnOffer, state.wizardDeck, wizard.id);
  state.wizardsOnOffer = nextOffer;
  state.wizardDeck = nextDeck;

  // Achievements are claimed on your own turn (page 14), so a winner whose turn it isn't has to wait for theirs.
  const claimed = duel.leaderId === duel.starterId ? claimAchievements(state, winner) : [];
  state.lastDuel = {
    id: `${state.turnNumber}-${duel.starterId}-${wizard.id}`,
    starterId: duel.starterId,
    winnerId: winner.id,
    amount: duel.highestBid,
    turnNumber: state.turnNumber,
    message: `${callName(winner)} won ${wizard.name} for ${duel.highestBid} mana${prize > 0 ? ` and got ${prize} gold` : ''}.${claimedText(claimed)}`,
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

  if (nextState.prompts?.length && action !== 'choose' && action !== 'keepResearchedSpell') {
    return { nextState: state, result: { ok: false, message: 'Finish what you started first.' } as ActionResult };
  }

  const player = nextState.players[playerIndex];
  // What the others did can have met a tile since this player's last turn, and the action may spend what it takes (page 14).
  const claimedFirst = claimAchievements(nextState, player);
  const refuse = (message: string) => ({ nextState: state, result: { ok: false, message } as ActionResult });
  let result: ActionResult = { ok: false, message: 'That action could not be completed.' };
  // Payload: toId, reagents and mana. It leaves the action free.
  if (action === 'giveToFriend') {
    const friend = nextState.players.find(other => other.id === payload.toId);
    const { reagents, mana } = cleanGift(payload);
    const size = giftSize({ reagents });
    if (!canGive(state, player) || !friend || !areTeammates(state, player, friend)) return refuse('You can\'t give anything now.');
    if ([...REAGENTS.map(reagent => reagents[reagent]), mana].some(amount => !Number.isInteger(amount) || amount < 0) || size + mana === 0) {
      return refuse('Choose what to give.');
    }
    if (size > GIFT_REAGENTS || mana > GIFT_MANA) return refuse(`You can give up to ${GIFT_REAGENTS} reagents and ${GIFT_MANA} mana.`);
    if (!canPay(player.resources, reagents) || player.resources.mana < mana) return refuse('You don\'t have that much.');
    if (reagentTotal(friend.resources) + size > storageLimit(friend)) return refuse(`${callName(friend)} has no room for that many reagents.`);
    payReagents(player.resources, reagents);
    REAGENTS.forEach(reagent => { friend.resources[reagent] += reagents[reagent]; });
    player.resources.mana -= mana;
    friend.resources.mana += mana;
    nextState.hasGiven = true;
    nextState.gifts = [...(state.gifts ?? []), { fromId: player.id, toId: friend.id, reagents, mana }];
    const given = [...(size > 0 ? [formatBundle(reagents)] : []), ...(mana > 0 ? [`${mana} mana`] : [])].join(' and ');
    return { nextState, result: { ok: true, message: `Gave ${callName(friend)} ${given}.${claimedText(claimedFirst)}` } };
  }
  // A duel ends the turn by itself, and losing one costs nothing.
  const isAnswer = ['choose', 'keepResearchedSpell'].includes(action);
  if (!isAnswer && nextState.hasActed && !nextState.bonusActions) return refuse('You have already used your action this turn.');
  if (!isAnswer && action !== 'recruitWizard') {
    if (nextState.hasActed && nextState.bonusActions) nextState.bonusActions -= 1;
    nextState.hasActed = true;
  }

  switch (action) {
    // Payload: cardId, take (which of the shown reagents), bonus (for Bloom) and swapHalves (for Miracle).
    case 'gatherResources': {
      const card = player.resourceCards.find(resourceCard => resourceCard.id === payload.cardId);
      if (!card) return refuse('Choose a valid reagent card.');
      if (payload.swapHalves && !hasCast(player, 'miracle')) return refuse('Only the spell Miracle can swap the halves of a card.');
      const [half, raised] = payload.swapHalves ? [card.increase, card.gather] : [card.gather, card.increase];
      const shown = shownReagents(nextState, half);
      const limit = gatherLimit(nextState, player, shown);
      const take: ResourceOptions = payload.take ?? bestTake(shown, limit, nextState.resources);
      if (REAGENTS.some(reagent => !(take[reagent] >= 0 && take[reagent] <= shown[reagent])) || reagentTotal(take) !== limit) {
        return refuse(`Choose ${limit} of the reagents on the card.`);
      }
      const extra = wizardReagents(player);
      const bloomCount = player.spells.filter(spell => spell.isCast && spell.effect === 'bloom').length;
      const bonus: Reagent = REAGENTS.includes(payload.bonus)
        ? payload.bonus
        : REAGENTS.reduce((best, reagent) => (nextState.resources[reagent] > nextState.resources[best] ? reagent : best));
      extra[bonus] += bloomCount;
      REAGENTS.forEach(reagent => {
        player.resources[reagent] += take[reagent] + extra[reagent];
        nextState.resources[reagent] = Math.min(TRACK_MAX, nextState.resources[reagent] + raised[reagent]);
      });
      const manaGained = hasCast(player, 'manaGarden') ? 5 : 0;
      player.resources.mana += manaGained;
      replaceGatherCard(nextState, player, card.id);
      nextState.prompts = [{ kind: 'storage' }, { kind: 'cast', many: false }];
      const gathered = reagentBundle(reagent => take[reagent] + extra[reagent]);
      result = { ok: true, message: `Gathered ${formatBundle(gathered)}${manaGained > 0 ? ` and ${manaGained} mana` : ''}.` };
      break;
    }
    // Payload: resource, quantity, second (another resource and quantity, for Adept Conversion)
    // and transform (from, to and how many to make, for Transform). Or mix: any reagents, for 1 mana each.
    case 'convertResourcesToMana': {
      if (payload.mix) {
        // Page 11: this doesn't change the values.
        const mix: ResourceOptions = { ...noReagents(), ...payload.mix };
        const total = reagentTotal(mix);
        if (total === 0 || REAGENTS.some(reagent => !Number.isInteger(mix[reagent]) || mix[reagent] < 0)) return refuse('Choose the reagents to convert.');
        if (!canPay(player.resources, mix)) return refuse('You don\'t have those reagents.');
        payReagents(player.resources, mix);
        player.resources.mana += total;
        player.reagentsConverted += total;
        noteTrade(player, total, REAGENTS.filter(reagent => mix[reagent] > 0).map(resource => ({ resource, quantity: mix[resource] })));
        result = { ok: true, message: `Converted ${formatBundle(mix)} into ${total} mana.` };
        break;
      }
      const { transform } = payload;
      if (transform) {
        const { from, to, count } = transform as { from: Reagent; to: Reagent; count: number };
        const isValid = hasCast(player, 'transform') && REAGENTS.includes(from) && REAGENTS.includes(to) && from !== to &&
          Number.isInteger(count) && count > 0 && player.resources[from] >= 2 * count;
        if (!isValid) return refuse('You can\'t trade those reagents.');
        player.resources[from] -= 2 * count;
        player.resources[to] += count;
      }
      const sales = [payload, ...(payload.second ? [payload.second] : [])]
        .map(({ resource, quantity }) => ({ resource: resource as Reagent, quantity: Number(quantity ?? 0) }));
      if (sales.length > 1 && (!hasCast(player, 'adeptConversion') || sales[0].resource === sales[1].resource)) {
        return refuse('You can only convert one kind of reagent.');
      }
      if (sales.some(({ resource, quantity }) => !REAGENTS.includes(resource) || !Number.isInteger(quantity) || quantity < 1)) {
        return refuse('Select a reagent and a valid quantity.');
      }
      const short = sales.find(({ resource, quantity }) => player.resources[resource] < quantity);
      if (short) return refuse(`You only have ${player.resources[short.resource]} ${REAGENT_LABELS[short.resource]}.`);
      // Energize raises one reagent's value before it is converted.
      if (hasCast(player, 'energize')) {
        nextState.resources[sales[0].resource] = Math.min(TRACK_MAX, nextState.resources[sales[0].resource] + ENERGIZE_BONUS);
      }
      const manaGained = sales.reduce((sum, { resource, quantity }) => {
        const value = nextState.resources[resource];
        player.resources[resource] -= quantity;
        nextState.resources[resource] = Math.max(1, value - quantity);
        player.reagentsConverted += quantity;
        return sum + value * quantity;
      }, 0);
      player.resources.mana += manaGained;
      noteTrade(player, manaGained, sales);
      const sold = sales.map(({ resource, quantity }) => `${quantity} ${REAGENT_LABELS[resource]}`).join(' and ');
      result = { ok: true, message: `Converted ${sold} into ${manaGained} mana.` };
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
      return { nextState, result: { ok: true, message: `${message}${claimedText(claimedFirst)}` } };
    }
    case 'researchSpell': {
      const spell = nextState.spellsOnOffer.find(card => card.id === payload.spellId);
      const castNow = Boolean(payload.castNow);
      if (!spell) return { nextState: state, result: { ok: false, message: 'Choose a spell to research.' } };
      const price = researchCost(nextState);
      if (player.resources.mana < price) return refuse(`Researching a spell costs ${price} mana.`);
      player.resources.mana -= price;
      const researchedSpell = { ...spell, isCast: false, cost: cloneResourceBundle(spell.cost), manaCost: SPELL_RESEARCH_COST };
      player.spells.push(researchedSpell);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.spellsOnOffer, nextState.spellDeck, spell.id);
      nextState.spellsOnOffer = nextOffer;
      nextState.spellDeck = nextDeck;
      const castMessage = castNow ? castSpell(nextState, player, spell.id) : null;
      result = { ok: true, message: `Researched ${spell.name}. ${castMessage ?? 'It is ready to cast later.'}` };
      break;
    }
    case 'createTower': {
      const tower = nextState.towersOnOffer.find(card => card.id === payload.towerId);
      const paymentMethod = payload.paymentMethod as 'gold' | 'reagents';
      if (!tower) return { nextState: state, result: { ok: false, message: 'Choose a tower to create.' } };
      const price = towerPrice(player, tower);
      if (paymentMethod === 'reagents') {
        if (!canPay(player.resources, price.reagents)) return refuse(`You cannot afford ${tower.name} with reagents.`);
        payReagents(player.resources, price.reagents);
      } else {
        if (player.resources.gold < price.gold) return refuse(`You need ${price.gold} gold to create ${tower.name}.`);
        player.resources.gold -= price.gold;
      }
      player.towers.push(tower);
      player.towerBuiltOnTurns.push(nextState.turnNumber);
      onTowerBuilt(nextState);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.towersOnOffer, nextState.towerDeck, tower.id);
      nextState.towersOnOffer = nextOffer;
      nextState.towerDeck = nextDeck;
      result = {
        ok: true,
        message: paymentMethod === 'reagents'
          ? `Created ${tower.name} by spending ${formatBundle(price.reagents)}.`
          : `Created ${tower.name} by spending ${price.gold} gold.`,
      };
      break;
    }
    case 'summonFamiliar': {
      const familiar = nextState.familiarsOnOffer.find(card => card.id === payload.familiarId);
      const power = payload.action as FamiliarPowerId;
      if (!familiar) return refuse('Choose a familiar to summon.');
      if (!FAMILIAR_POWERS.includes(power)) return refuse('Choose a familiar action.');
      if (!familiarPowerIsOpen(nextState, power)) {
        return refuse(power === 'newResearch' ? 'There are no new spells left to research.' : 'There is no treasure left in the dungeon.');
      }
      const price = familiarPrice(nextState, player, familiar);
      if (player.resources.mana < price) return refuse(`You need ${price} mana to summon ${familiar.name}.`);
      player.resources.mana -= price;
      player.familiars.push(familiar);
      const { nextOffer, nextDeck } = removeCardFromOffer(nextState.familiarsOnOffer, nextState.familiarDeck, familiar.id);
      nextState.familiarsOnOffer = nextOffer;
      nextState.familiarDeck = nextDeck;
      onFamiliarSummoned(nextState);
      const gift = hasRule(nextState, 'familiarGifts') ? FAMILIAR_GIFT_GOLD : 0;
      if (gift > 0) gainGold(player, gift);
      const powerMessage = applyFamiliarPower(nextState, player, familiar, power);
      result = { ok: true, message: gift > 0 ? `${familiar.name} brought ${gift} gold. ${powerMessage}` : powerMessage };
      break;
    }
    case 'enterDungeon': {
      if (!dungeonIsOpen(nextState)) return refuse('There is no treasure left in the dungeon.');
      if (!canDelve(nextState, player)) return refuse('You need a familiar to enter the dungeon.');
      result = { ok: true, message: divineDungeon(nextState, player) };
      break;
    }
    // Answers the question on top of nextState.prompts. Payload: choiceId, the spellIds to cast, or the reagents that were picked.
    case 'choose': {
      const message = answerPrompt(nextState, payload);
      if (message === null) return refuse('That choice isn\'t possible.');
      result = { ok: true, message };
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

  const effects = settlePrompts(nextState);
  const claimed = [...claimedFirst, ...claimAchievements(nextState, player)];
  result = { ...result, message: `${[result.message, ...effects].join(' ')}${claimedText(claimed)}`.trim() };
  return { nextState, result };
};

// The spell that stops each kind of monster from hitting.
const BLOCK_SPELLS: Record<MonsterKind, string> = {
  Goblinoid: 'blockGoblin', Undead: 'blockUndead', Giant: 'blockGiant', 'Dungeon Denizen': 'blockDenizens',
};

const controlsUndead = (player: Player, card: DungeonCard) => card.monsterKind === 'Undead' && hasCast(player, 'controlUndead');

export const drawnHits = (player: Player, card: DungeonCard) => {
  if (card.type === 'trap') return TRAP_HITS;
  if (card.type !== 'monster') return 0;
  const isBlocked = card.monsterKind && hasCast(player, BLOCK_SPELLS[card.monsterKind]);
  return isBlocked || controlsUndead(player, card) ? 0 : 1;
};

// Returns the card, or null when the player is defeated or can't draw.
export const drawDungeonCardState = (state: GameState, playerId: string) => {
  const nextState = cloneState(state);
  const player = nextState.players[nextState.currentPlayerIndex];
  const card = nextState.dungeonDeck.pop();
  if (player?.id !== playerId || !isInDungeon(state) || !card) return { nextState: state, drawnCard: null };

  const hits = drawnHits(player, card);
  // A blocked monster gives 1 gold instead of a hit. With Control Undead the monster itself is kept.
  const bounty = card.type === 'monster' && hits === 0 && !controlsUndead(player, card) ? 1 : 0;
  const drawnCard = { ...card, hits, bounty };
  player.dungeonDrawnThisExpedition.push(drawnCard);
  player.dungeonHits += drawnCard.hits;

  if (player.dungeonHits >= hitsToDefeat(player)) {
    noteDefeat(player, player.dungeonDrawnThisExpedition, card);
    nextState.dungeonDeck = shuffleArray([...nextState.dungeonDeck, ...player.dungeonDrawnThisExpedition]);
    player.beatenBy = drawnCard;
    player.dungeonHits = 0;
    player.dungeonDrawnThisExpedition = [];
    leaveDungeon(nextState);
    claimAchievements(nextState, player);
    return { nextState, drawnCard: null };
  }

  return { nextState, drawnCard };
};

export const endDungeonExpeditionState = (state: GameState, playerId: string) => {
  const nextState = cloneState(state);
  const player = nextState.players[nextState.currentPlayerIndex];
  if (player?.id !== playerId || !isInDungeon(state)) return state;

  const drawn = player.dungeonDrawnThisExpedition;
  noteRun(player, drawn);
  const undead = drawn.filter(card => controlsUndead(player, card));
  const treasures = drawn.filter(card => card.type === 'treasure' || card.type === 'item');
  keepTreasures(player, treasures);
  gainGold(player, dungeonGold(drawn) - dungeonGold(treasures));
  player.undead = [...(player.undead ?? []), ...undead];
  player.dungeonHits = 0;
  player.dungeonDrawnThisExpedition = [];
  const returned = drawn.filter(card => (card.type === 'monster' || card.type === 'trap') && !undead.includes(card));
  nextState.dungeonDeck = shuffleArray([...nextState.dungeonDeck, ...returned]);
  leaveDungeon(nextState);
  claimAchievements(nextState, player);
  return nextState;
};

// Whether the active player has nothing left to do this turn. The rulebook gives one action a turn (page 8) and nothing
// after it, apart from what the action itself brings, such as casting a spell. Those choices are in the prompts.
export const turnIsDone = (state: GameState) => {
  if (state.gameEnded || state.pendingResearch || state.duel || state.prompts?.length) return false;
  return wonOwnDuel(state) || (Boolean(state.hasActed) && !state.bonusActions);
};

// The old offer goes to the bottom of its deck, so no card is lost and the decks run out as fast as ever.
const restockMarket = (state: GameState) => {
  const wizards = dealOffer([...state.wizardsOnOffer, ...state.wizardDeck], 2);
  const spells = dealOffer([...state.spellsOnOffer, ...state.spellDeck], 4);
  Object.assign(state, {
    wizardDeck: wizards.deck, wizardsOnOffer: wizards.offer, spellDeck: spells.deck, spellsOnOffer: spells.offer,
  });
};

export const endTurnState = (state: GameState): GameState => {
  if (state.pendingResearch || state.duel || state.prompts?.length) return state;
  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  const nextTurnNumber = nextPlayerIndex === 0 ? state.turnNumber + 1 : state.turnNumber;
  const nextState = cloneState(state);
  noteTurnEnd(nextState, nextPlayerIndex);
  nextState.players.forEach(player => {
    player.goldEarnedThisTurn = 0;
    delete player.beatenBy;
  });
  const ended = {
    ...nextState,
    hasActed: false,
    bonusActions: actionsPerTurn(state, state.players[nextPlayerIndex]) - 1,
    ...(isTeamGame(state) ? { hasGiven: false, gifts: (state.gifts ?? []).filter(({ toId }) => toId !== state.players[state.currentPlayerIndex].id) } : {}),
    currentPlayerIndex: nextPlayerIndex,
    turnNumber: nextTurnNumber,
    // Finish the round first, so that every player gets the same number of turns.
    gameEnded: state.gameEnded || (nextPlayerIndex === 0 && isFinalRound(state)),
  };
  if (nextPlayerIndex === 0 && !ended.gameEnded) {
    strikeMarket(ended);
    if (hasRule(ended, 'restlessMarket')) restockMarket(ended);
  }
  return ended;
};

// Once players end a turn themselves, what an AI player did in their place is old news.
const withoutStandIn = (state: GameState, playerId: string): GameState =>
  (state.aiMoves ? { ...state, aiMoves: state.aiMoves.filter(move => move.playerId !== playerId) } : state);

// 'gone' means the room was deleted, or this player is signed out or not in it.
export type RoomStatus = 'loading' | 'live' | 'reconnecting' | 'gone';

export const GameStateContext = createContext<{
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  takeTurn: (playerId: string, action: string, payload?: any) => Promise<ActionResult>;
  drawDungeonCard: (playerId: string) => Promise<DungeonCard | null>;
  endDungeonExpedition: (playerId: string) => Promise<void>;
  endTurn: () => Promise<void>;
  // Makes a move in an online game for a player who isn't there. The server refuses it if they are.
  playForOther: (update: (state: GameState) => GameState) => Promise<void>;
  initializeGame: (players: InitializePlayer[], options?: GameOptions) => GameState;
  startSoloGame: (kingdom: string, opponents: { name: string; difficulty: AiDifficulty }[], displayName?: string, options?: GameOptions) => void;
  // Starts a game against AI players that was set up elsewhere.
  startLocalGame: (state: GameState) => void;
  // Goes back to the solo game saved in this browser.
  resumeSoloGame: () => void;
  resumeStoryGame: () => void;
  resumeHolidayGame: () => void;
  startDailyGame: (day: string, uid: string, displayName?: string) => void;
  resumeDailyGame: () => void;
  attachToRoom: (roomCode: string, viewerUid: string) => void;
  leaveRoom: () => void;
  activeRoomCode: string | null;
  viewerPlayerId: string | null;
  // Set while this person watches a friend's game without playing in it, see components/Watch.
  watcherUid: string | null;
  isMyTurn: boolean;
  roomStatus: RoomStatus;
  // Some of this player's moves have not reached the server yet.
  hasUnsavedMoves: boolean;
  // Goes up each time the server turned down a move and the board went back to the real state.
  refusedMoves: number;
  // Nobody moves while this is true, not even the AI players.
  isPaused: boolean;
  // Who is waiting for whom to agree to a pause or an end, in online games.
  table: Pick<GameRoom, 'proposal' | 'paused'>;
}>({
  gameState: defaultState,
  setGameState: () => {},
  takeTurn: async () => ({ ok: false, message: 'Action unavailable.' }),
  drawDungeonCard: async () => null,
  endDungeonExpedition: async () => {},
  endTurn: async () => {},
  playForOther: async () => {},
  initializeGame: () => defaultState,
  startSoloGame: () => {},
  startLocalGame: () => {},
  resumeSoloGame: () => {},
  resumeStoryGame: () => {},
  resumeHolidayGame: () => {},
  startDailyGame: () => {},
  resumeDailyGame: () => {},
  attachToRoom: () => {},
  leaveRoom: () => {},
  activeRoomCode: null,
  viewerPlayerId: null,
  watcherUid: null,
  isMyTurn: true,
  roomStatus: 'loading',
  hasUnsavedMoves: false,
  refusedMoves: 0,
  isPaused: false,
  table: {},
});

export const useGameState = () => useContext(GameStateContext);

export const GameStateProvider = ({ children }: { children: ReactNode }) => {
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() => localStorage.getItem(ACTIVE_ROOM_KEY));
  const [gameState, setRenderedState] = useState<GameState>(() => (activeRoomCode ? null : loadFirstGame() ?? loadLastLocalGame()) ?? defaultState);
  // Always the newest state, so a local move can return its result without waiting for a render.
  const latestState = useRef(gameState);
  const [viewerUid, setViewerUid] = useState<string | null>(() => localStorage.getItem(ACTIVE_UID_KEY));

  const setGameState = useCallback((update: React.SetStateAction<GameState>) => {
    latestState.current = typeof update === 'function' ? withDailyLuck(latestState.current, () => update(latestState.current)) : update;
    setRenderedState(latestState.current);
    noteState(latestState.current, localStorage.getItem(ACTIVE_ROOM_KEY), localStorage.getItem(ACTIVE_UID_KEY));
  }, []);

  // Saved after every move, so that reloading the page doesn't take one back.
  useEffect(() => {
    if (activeRoomCode || !isSoloGame(latestState.current)) return;
    saveLocalGame(latestState.current);
  }, [activeRoomCode, gameState]);

  const onlineGame = useRef<OnlineGame | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('loading');
  const latestStatus = useRef(roomStatus);
  latestStatus.current = roomStatus;
  const [hasUnsavedMoves, setHasUnsavedMoves] = useState(false);
  const [refusedMoves, setRefusedMoves] = useState(0);
  const [table, setTable] = useState<Pick<GameRoom, 'proposal' | 'paused'>>({});

  useEffect(() => {
    if (!activeRoomCode) return;
    setRoomStatus('loading');
    setHasUnsavedMoves(false);
    setTable({});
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
        setTable({ proposal: room.proposal, paused: room.paused });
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

  // Call this before the room is swapped for another game.
  const rememberRoom = useCallback(() => {
    const code = localStorage.getItem(ACTIVE_ROOM_KEY);
    const uid = localStorage.getItem(ACTIVE_UID_KEY);
    const { players, gameEnded } = latestState.current;
    // Right after a reload the room may not have loaded yet, so it could well be unfinished.
    const isFinished = gameEnded && players.some(player => player.id === uid);
    if (code && uid && !isFinished && latestStatus.current !== 'gone') {
      localStorage.setItem(LEFT_ROOM_KEY, JSON.stringify({ code, uid }));
    }
  }, []);

  const attachToRoom = useCallback((roomCode: string, nextViewerUid: string) => {
    if (localStorage.getItem(ACTIVE_ROOM_KEY) !== roomCode) rememberRoom();
    if (loadLeftRoom()?.code === roomCode) localStorage.removeItem(LEFT_ROOM_KEY);
    setActiveRoomCode(roomCode);
    setViewerUid(nextViewerUid);
    localStorage.setItem(ACTIVE_ROOM_KEY, roomCode);
    localStorage.setItem(ACTIVE_UID_KEY, nextViewerUid);
  }, [rememberRoom]);

  const leaveRoom = useCallback(() => {
    setActiveRoomCode(null);
    setViewerUid(null);
    localStorage.removeItem(ACTIVE_ROOM_KEY);
    localStorage.removeItem(ACTIVE_UID_KEY);
  }, []);

  const initializeGame = (players: InitializePlayer[], options?: GameOptions) => {
    const state = askForStart(buildInitialGameState(players, options));
    setGameState(state);
    return state;
  };

  const startLocalGame = (state: GameState) => {
    rememberRoom();
    leaveRoom();
    setViewerUid(SOLO_PLAYER_ID);
    localStorage.setItem(ACTIVE_UID_KEY, SOLO_PLAYER_ID);
    setGameState(state);
    saveLocalGame(state);
  };

  const startSoloGame = (kingdom: string, opponents: { name: string; difficulty: AiDifficulty }[], displayName?: string, options?: GameOptions) =>
    startLocalGame(buildSoloGameState(kingdom, opponents, displayName, options));

  const startDailyGame = (day: string, uid: string, displayName?: string) =>
    startLocalGame(buildDailyGameState(day, uid, displayName));

  const resumeSoloGame = () => {
    const saved = loadSoloGame();
    if (saved) startLocalGame(saved);
  };

  const resumeDailyGame = () => {
    const saved = loadDailyGame();
    if (saved) startLocalGame(saved);
  };

  const resumeStoryGame = () => {
    const saved = loadStoryGame();
    if (saved) startLocalGame(saved);
  };

  const resumeHolidayGame = () => {
    const saved = loadHolidayGame();
    if (saved) startLocalGame(saved);
  };

  const viewerPlayerId = useMemo(
    () => gameState.players.find(player => player.id === viewerUid)?.id ?? null,
    [gameState.players, viewerUid],
  );
  const isPaused = !gameState.gameEnded && Boolean(activeRoomCode ? table.paused : gameState.isPaused);
  const isMyTurn = viewerPlayerId ? gameState.players[gameState.currentPlayerIndex]?.id === viewerPlayerId : true;

  const change = async <T,>(update: (state: GameState) => { nextState: GameState; result: T }): Promise<T> => {
    if (activeRoomCode) {
      if (!onlineGame.current) throw new Error('The game has not loaded yet.');
      return onlineGame.current.act(update);
    }
    const { nextState, result } = withDailyLuck(latestState.current, () => update(latestState.current));
    setGameState(nextState);
    return result;
  };

  // For the replay after the game.
  const note = (before: GameState, playerId: string, action: string, payload: any, message: string) => {
    if (playerId === viewerPlayerId) noteDecision(before, activeRoomCode, viewerPlayerId, { action, payload, message });
  };

  const takeTurn = async (playerId: string, action: string, payload: any = {}) => {
    const update = (state: GameState) => applyPlayerAction(state, playerId, action, payload);
    if (activeRoomCode && playerId !== viewerPlayerId) {
      await onlineGame.current?.actForOther(update);
      return { ok: true, message: '' };
    }
    const before = latestState.current;
    const result = await change(update);
    if (result.ok) note(before, playerId, action, payload, result.message);
    return result;
  };

  const drawDungeonCard = async (playerId: string) => {
    const before = latestState.current;
    const card = await change(state => {
      const { nextState, drawnCard } = drawDungeonCardState(state, playerId);
      return { nextState, result: drawnCard };
    });
    note(before, playerId, 'drawDungeonCard', {}, '');
    return card;
  };

  const endDungeonExpedition = async (playerId: string) => {
    const before = latestState.current;
    await change(state => ({ nextState: endDungeonExpeditionState(state, playerId), result: undefined }));
    note(before, playerId, 'endDungeonExpedition', {}, '');
  };

  const playForOther = async (update: (state: GameState) => GameState) => {
    await onlineGame.current?.actForOther(state => ({ nextState: update(state), result: undefined }));
  };

  const endTurn = () => {
    const endingPlayerId = latestState.current.players[latestState.current.currentPlayerIndex]?.id;
    return change(state => ({
      // If this is worked out again on a newer state, or runs twice, it must not end someone else's turn.
      nextState: state.players[state.currentPlayerIndex]?.id === endingPlayerId && (state.hasActed || wonOwnDuel(state)) ? withoutStandIn(endTurnState(state), endingPlayerId) : state,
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
        playForOther,
        initializeGame,
        startSoloGame,
        startLocalGame,
        resumeSoloGame,
        resumeStoryGame,
        resumeHolidayGame,
        startDailyGame,
        resumeDailyGame,
        attachToRoom,
        leaveRoom,
        activeRoomCode,
        viewerPlayerId,
        watcherUid: null,
        isMyTurn,
        roomStatus,
        hasUnsavedMoves,
        refusedMoves,
        isPaused,
        table,
      }}
    >
      {children}
    </GameStateContext.Provider>
  );
};
