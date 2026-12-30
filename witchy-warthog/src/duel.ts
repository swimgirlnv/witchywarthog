import type { GameState, Player, Wizard } from './contexts/GameStateContext';

// Wizard's Duel, the auction on page 11 of the official rulebook:
// https://gamers-hq.de/media/pdf/85/81/62/LizardWizard-Rulebook-na.pdf
// Everyone bids or passes in turn order, starting with the player who picked the wizard. A pass is final.
// The rulebook names no lowest bid, so an opening bid is at least 1 mana and every later bid beats the last one.

export interface Duel {
  wizardId: string;
  starterId: string;
  // Whose turn it is to bid or pass.
  bidderId: string;
  leaderId: string;
  highestBid: number;
  // The last bid of everyone who has bid so far.
  bids: Record<string, number>;
  passedIds: string[];
  // Those of the passed players who were passed because they didn't have enough mana to bid higher.
  shortOfManaIds: string[];
}

export interface DuelResult {
  id: string;
  starterId: string;
  winnerId: string;
  amount: number;
  // The round it was fought in.
  turnNumber: number;
  message: string;
  // How the bidding went, for the result window.
  wizard: Wizard;
  duel: Duel;
}

// How long an online player has to bid before they count as passing. firestore.rules has the same number.
export const BID_SECONDS = 45;

export const duelWizard = (state: GameState): Wizard | undefined =>
  state.wizardsOnOffer.find(wizard => wizard.id === state.duel?.wizardId);

export const duelResultThisTurn = (state: GameState): DuelResult | null => {
  const starterId = state.players[state.currentPlayerIndex].id;
  const result = state.lastDuel;
  return result && result.turnNumber === state.turnNumber && result.starterId === starterId ? result : null;
};

// Winning the duel you started ends your turn.
export const wonOwnDuel = (state: GameState) => {
  const result = duelResultThisTurn(state);
  return result !== null && result.winnerId === result.starterId;
};

// Losing the duel you started leaves you free to take any other action.
export const lostOwnDuel = (state: GameState) => {
  const result = duelResultThisTurn(state);
  return result !== null && result.winnerId !== result.starterId;
};

export const checkBid = (state: GameState, player: Player, amount: number): string | null => {
  const lowest = (state.duel?.highestBid ?? 0) + 1;
  if (!Number.isInteger(amount) || amount < lowest) return `Your bid must be at least ${lowest} mana.`;
  if (amount > player.resources.mana) return `You only have ${player.resources.mana} mana.`;
  return null;
};

export const openDuel = (starterId: string, wizardId: string, amount: number): Duel => ({
  wizardId,
  starterId,
  bidderId: starterId,
  leaderId: starterId,
  highestBid: amount,
  bids: { [starterId]: amount },
  passedIds: [],
  shortOfManaIds: [],
});

export const placeBid = (duel: Duel, amount: number): Duel => ({
  ...duel,
  leaderId: duel.bidderId,
  highestBid: amount,
  bids: { ...duel.bids, [duel.bidderId]: amount },
});

export const passBid = (duel: Duel): Duel => ({ ...duel, passedIds: [...duel.passedIds, duel.bidderId] });

// Moves the bidding on to the next player who can bid. It is over when only the leader is left.
// Teammates don't bid against each other. They can still bid later, if someone else takes the lead.
export const nextBidder = (
  duel: Duel, players: Player[], areTeammates: (one: Pick<Player, 'id'>, other: Pick<Player, 'id'>) => boolean = () => false,
): { duel: Duel; isOver: boolean } => {
  const seat = players.findIndex(player => player.id === duel.bidderId);
  const passedIds = [...duel.passedIds];
  // Duels saved before this field existed don't have it.
  const shortOfManaIds = [...(duel.shortOfManaIds ?? [])];
  for (let step = 1; step <= players.length; step += 1) {
    const { id, resources } = players[(seat + step) % players.length];
    if (id === duel.leaderId) break;
    if (passedIds.includes(id) || areTeammates({ id }, { id: duel.leaderId })) continue;
    // With two players, the one who starts the duel may only bid once.
    const usedOnlyBid = players.length === 2 && id === duel.starterId;
    // A bid can't be higher than the mana you have, so passing is all that is left.
    const isShortOfMana = resources.mana <= duel.highestBid;
    if (!usedOnlyBid && !isShortOfMana) return { duel: { ...duel, bidderId: id, passedIds, shortOfManaIds }, isOver: false };
    passedIds.push(id);
    if (!usedOnlyBid) shortOfManaIds.push(id);
  }
  return { duel: { ...duel, passedIds, shortOfManaIds }, isOver: true };
};
