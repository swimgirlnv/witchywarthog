import type { GameState, Player } from './contexts/GameStateContext';
import { reagentTotal } from './rules';
import { scorePlayer } from './scoring';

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

// The deck that ends the game, once one has run out.
export const emptyDeck = (state: GameState) => DECK_NAMES.find(name => deckProgress(state, name).left === 0);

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
    ...gained(player => player.wizards).map(card => `🧙 ${card.name}`),
    ...gained(player => player.towers).map(card => `🏰 ${card.name}`),
    ...gained(player => player.familiars).map(card => `🦎 ${card.name}`),
    ...gained(player => player.spells).map(card => `📜 ${card.name}`),
    ...is.spells.filter(spell => spell.isCast && !castBefore.has(spell.id)).map(spell => `Cast ${spell.name}`),
    ...gained(player => player.achievements).map(tile => `🏅 ${tile.title}`),
    ...(treasures > 0 ? [`🗝️ ${treasures} from the dungeon`] : []),
    ...amounts.filter(([, amount]) => amount !== 0).map(([label, amount]) => `${signed(amount)} ${label}${label === 'reagent' && Math.abs(amount) !== 1 ? 's' : ''}`),
  ];
};

export interface Seen {
  gameKey: string;
  // The furthest turn seen. A move that the server turns down can take the board back, but never this.
  turn: number;
  turnStart: GameState;
  lowDecks: DeckName[];
  finalRound: boolean;
  ended: boolean;
}

export interface Progress {
  // Set when a turn ended.
  turn?: { fromId: string; toId: string; isNewRound: boolean; recap: string[] };
  lowDecks: DeckProgress[];
  finalRound: boolean;
  ended: boolean;
}

const turnCount = (state: GameState) => state.turnNumber * state.players.length + state.currentPlayerIndex;

const lookAt = (gameKey: string, state: GameState): Seen => ({
  gameKey,
  turn: turnCount(state),
  turnStart: state,
  lowDecks: DECK_NAMES.filter(name => deckProgress(state, name).isLow),
  finalRound: Boolean(emptyDeck(state)),
  ended: state.gameEnded,
});

// Compares the game with the last look at it. Everything is reported once, and nothing on the first look,
// so that a reload doesn't bring back old news.
export const noticeProgress = (seen: Seen | null, gameKey: string, state: GameState): { seen: Seen; progress: Progress | null } => {
  const now = lookAt(gameKey, state);
  if (!seen || seen.gameKey !== gameKey) return { seen: now, progress: null };

  const turnsPassed = now.turn - seen.turn;
  const from = seen.turnStart.players[seen.turnStart.currentPlayerIndex];
  const progress: Progress = {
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
      recap: turnsPassed === 1 ? turnRecap(seen.turnStart, state, from.id) : [],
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
    },
    progress,
  };
};
