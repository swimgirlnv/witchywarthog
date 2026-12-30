import type { Familiar, GameState, Player, Spell, Tower, Wizard } from './contexts/GameStateContext';
import { SHORT_GAME_ROUNDS, hasRule } from './houseRules';
import { isFinalRound, reagentTotal } from './rules';
import { scorePlayer } from './scoring';
import { isPickingStart } from './spellEffects';

// How far along a game is, and what changed since the last look. The board turns this into effects.

export type DeckName = 'towers' | 'wizards' | 'familiars' | 'spells';
export const DECK_NAMES: DeckName[] = ['towers', 'wizards', 'familiars', 'spells'];

// From here on, players are warned that the end is near.
const LOW_DECK = 4;

export interface DeckProgress {
  name: DeckName;
  // Cards nobody has taken yet, face up or not. The game ends in the round this gets to 0.
  left: number;
  total: number;
  isLow: boolean;
}

export const deckProgress = (state: GameState, name: DeckName): DeckProgress => {
  const [deck, offer] = {
    towers: [state.towerDeck, state.towersOnOffer],
    wizards: [state.wizardDeck, state.wizardsOnOffer],
    familiars: [state.familiarDeck, state.familiarsOnOffer],
    spells: [state.spellDeck, state.spellsOnOffer],
  }[name];
  const left = deck.length + offer.length;
  const taken = state.players.reduce((sum, player) => sum + player[name].length, 0);
  return { name, left, total: left + taken, isLow: left <= LOW_DECK };
};

// The deck that ends the game, once one has run out. A game can also end after a set number of rounds, see isFinalRound.
export const emptyDeck = (state: GameState) => DECK_NAMES.find(name => deckProgress(state, name).left === 0);

// How near the end is, from 0 at the start to 1 once a deck has run out. The sky over the board follows it.
export const nightfall = (state: GameState) => Math.max(
  hasRule(state, 'shortGame') ? Math.min(1, (state.turnNumber - 1) / (SHORT_GAME_ROUNDS - 1)) : 0,
  ...DECK_NAMES.map(name => {
    const { left, total } = deckProgress(state, name);
    return 1 - left / Math.max(1, total);
  }),
);

// Turns still to come this round, after the one being played.
export const turnsAfterThis = (state: GameState) => state.players.length - 1 - state.currentPlayerIndex;

const signed = (amount: number) => (amount > 0 ? `+${amount}` : `−${-amount}`);

// What a player's turn did for them, in a few short pieces.
export const turnRecap = (before: GameState, after: GameState, playerId: string): string[] => {
  const was = before.players.find(player => player.id === playerId);
  const is = after.players.find(player => player.id === playerId);
  if (!was || !is) return [];

  const gained = <T extends { id: string }>(pick: (player: Player) => T[]) => {
    const had = new Set(pick(was).map(card => card.id));
    return pick(is).filter(card => !had.has(card.id));
  };
  const castBefore = new Set(was.spells.filter(spell => spell.isCast).map(spell => spell.id));
  const treasures = is.dungeonTreasures.length - was.dungeonTreasures.length;
  const amounts: [string, number][] = [
    ['VP', scorePlayer(is, after.players).total - scorePlayer(was, before.players).total],
    ['mana', is.resources.mana - was.resources.mana],
    ['gold', is.resources.gold - was.resources.gold],
    ['reagent', reagentTotal(is.resources) - reagentTotal(was.resources)],
  ];

  return [
    ...gained(player => player.wizards).map(card => `Recruited ${card.name}`),
    ...gained(player => player.towers).map(card => `Built ${card.name}`),
    ...gained(player => player.familiars).map(card => `Summoned ${card.name}`),
    ...gained(player => player.spells).map(card => `Learned ${card.name}`),
    ...is.spells.filter(spell => spell.isCast && !castBefore.has(spell.id)).map(spell => `Cast ${spell.name}`),
    ...gained(player => player.achievements).map(tile => `Claimed ${tile.title}`),
    ...(treasures > 0 ? [`${treasures} from the dungeon`] : []),
    ...amounts.filter(([, amount]) => amount !== 0).map(([label, amount]) => `${signed(amount)} ${label}${label === 'reagent' && Math.abs(amount) !== 1 ? 's' : ''}`),
  ];
};

// Something worth an effect the moment it happens, in the middle of a turn or not.
export type Moment =
  | {
    kind: 'take';
    playerId: string;
    deck: DeckName;
    card: Tower | Wizard | Familiar | Spell;
    // Where the card was on offer, or -1.
    slot: number;
    // Set when it came from another player.
    fromPlayerId?: string;
  }
  | { kind: 'cast'; playerId: string; spell: Spell }
  | { kind: 'achievement'; playerId: string; id: string; title: string; points: number };

const OFFERS = { towers: 'towersOnOffer', wizards: 'wizardsOnOffer', familiars: 'familiarsOnOffer', spells: 'spellsOnOffer' } as const;

// Everything players have so far, each under a key of its own, so that nothing is shown twice.
const momentsSoFar = (state: GameState, before?: GameState): Map<string, Moment> => new Map(state.players.flatMap(player => [
  ...DECK_NAMES.flatMap(deck => player[deck].map((card): [string, Moment] => [`${player.id} took ${card.id}`, {
    kind: 'take',
    playerId: player.id,
    deck,
    card,
    slot: before ? before[OFFERS[deck]].findIndex(({ id }) => id === card.id) : -1,
    fromPlayerId: before?.players.find(other => other.id !== player.id && other[deck].some(({ id }) => id === card.id))?.id,
  }])),
  ...player.spells.filter(spell => spell.isCast).map((spell): [string, Moment] =>
    [`${player.id} cast ${spell.id}`, { kind: 'cast', playerId: player.id, spell }]),
  ...player.achievements.map(({ id, title, points }): [string, Moment] =>
    [`${player.id} achieved ${id}`, { kind: 'achievement', playerId: player.id, id, title, points }]),
]));

export interface Seen {
  gameKey: string;
  // The furthest turn seen. A move that the server turns down can take the board back, but never this.
  turn: number;
  turnStart: GameState;
  lowDecks: DeckName[];
  finalRound: boolean;
  ended: boolean;
  latest: GameState;
  moments: Set<string>;
}

export interface Progress {
  // Set when a turn ended.
  turn?: { fromId: string; toId: string; isNewRound: boolean; recap: string[] };
  moments: Moment[];
  lowDecks: DeckProgress[];
  finalRound: boolean;
  ended: boolean;
}

// The picks before the first turn count as one step, however many players there are.
const turnCount = (state: GameState) => state.turnNumber * state.players.length + (isPickingStart(state) ? -1 : state.currentPlayerIndex);

const lookAt = (gameKey: string, state: GameState): Seen => ({
  gameKey,
  turn: turnCount(state),
  turnStart: state,
  lowDecks: DECK_NAMES.filter(name => deckProgress(state, name).isLow),
  finalRound: isFinalRound(state),
  ended: state.gameEnded,
  latest: state,
  moments: new Set(momentsSoFar(state).keys()),
});

// Compares the game with the last look at it. Everything is reported once, and nothing on the first look,
// so that a reload doesn't bring back old news.
export const noticeProgress = (seen: Seen | null, gameKey: string, state: GameState): { seen: Seen; progress: Progress | null } => {
  const now = lookAt(gameKey, state);
  if (!seen || seen.gameKey !== gameKey) return { seen: now, progress: null };

  const turnsPassed = now.turn - seen.turn;
  const from = seen.turnStart.players[seen.turnStart.currentPlayerIndex];
  const newMoments = [...momentsSoFar(state, seen.latest)].filter(([key]) => !seen.moments.has(key)).map(([, moment]) => moment);
  const progress: Progress = {
    // After a gap, everything that was missed would play at once.
    moments: turnsPassed > 1 ? [] : newMoments,
    lowDecks: now.lowDecks.filter(name => !seen.lowDecks.includes(name)).map(name => deckProgress(state, name)),
    finalRound: now.finalRound && !seen.finalRound,
    ended: now.ended && !seen.ended,
  };
  if (turnsPassed > 0) {
    progress.turn = {
      fromId: from.id,
      toId: state.players[state.currentPlayerIndex].id,
      isNewRound: state.turnNumber > seen.turnStart.turnNumber,
      // After a gap there is no telling which of the turns did what.
      recap: turnsPassed === 1 && !isPickingStart(seen.turnStart) ? turnRecap(seen.turnStart, state, from.id) : [],
    };
  }
  return {
    seen: {
      gameKey,
      turn: Math.max(seen.turn, now.turn),
      turnStart: turnsPassed > 0 ? state : seen.turnStart,
      lowDecks: DECK_NAMES.filter(name => seen.lowDecks.includes(name) || now.lowDecks.includes(name)),
      finalRound: seen.finalRound || now.finalRound,
      ended: seen.ended || now.ended,
      latest: state,
      moments: new Set([...seen.moments, ...now.moments]),
    },
    progress,
  };
};
