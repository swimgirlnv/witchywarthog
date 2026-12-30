import type { GameState, Player } from './contexts/GameStateContext';
import type { AiDifficulty } from './ai/difficulty';
import { noReagents, REAGENTS, type Reagent, type ReagentBundle } from './cardLists/reagents';

// Team games: everyone in an online game plays together against Queen Glitterhoof, an AI player in the last seat.
// The more friends there are, the more actions she takes in each of her turns. The friends win if their points
// together are at least as many as hers. The players' browsers play her turns, see ai/useQueen.ts.

export type QueenMood = 'sleepy' | 'grumpy' | 'furious';

// firestore.rules lets anyone in the game move for the player with this id. No account can have it.
export const QUEEN_ID = 'queen-glitterhoof';

interface Mood {
  id: QueenMood;
  label: string;
  difficulty: AiDifficulty;
  // Extra mana at the start, by the number of friends: for each of them, or for her when it is below 0.
  // Tuned with simulated games. Friends who play like medium AI players beat her in about 75% of games when she is sleepy
  // and 30% when grumpy. Those who play like advanced ones do in about 85%, 75%, and 40% when furious.
  headStart: Record<number, number>;
}

export const QUEEN_MOODS: Mood[] = [
  { id: 'sleepy', label: 'Sleepy', difficulty: 'medium', headStart: { 2: 20, 3: 0, 4: 10 } },
  { id: 'grumpy', label: 'Grumpy', difficulty: 'advanced', headStart: { 2: 30, 3: -20, 4: 15 } },
  { id: 'furious', label: 'Furious', difficulty: 'expert', headStart: { 2: 40, 3: 0, 4: 20 } },
];

export const moodOf = (id?: string) => QUEEN_MOODS.find(mood => mood.id === id);

// So that an evening together has an end.
export const TEAM_ROUNDS = 15;
export const FEWEST_FRIENDS = 2;

type Table = Pick<GameState, 'queen' | 'players' | 'houseRules'>;

export const isTeamGame = ({ queen }: Pick<GameState, 'queen'>) => Boolean(queen);

export const isQueen = ({ id }: Pick<Player, 'id'>) => id === QUEEN_ID;

export const areTeammates = (state: Pick<GameState, 'queen'>, one: Pick<Player, 'id'>, other: Pick<Player, 'id'>) =>
  isTeamGame(state) && one.id !== other.id && !isQueen(one) && !isQueen(other);

export const teammatesOf = (state: Table, player: Player) => state.players.filter(other => areTeammates(state, player, other));

// Everyone this player plays against.
export const foesOf = (state: Table, player: Player) =>
  state.players.filter(other => other.id !== player.id && !areTeammates(state, player, other));

export const friendsIn = ({ players }: Pick<GameState, 'players'>) => players.filter(player => !isQueen(player));

// One player with many cards scores more than several with few, so she doesn't get an action for every friend.
const QUEEN_ACTIONS: Record<number, number> = { 2: 2, 3: 2, 4: 3 };

// A big team is further ahead of her in the few rounds of a quick game.
const QUICK_QUEEN_ACTIONS: Record<number, number> = { 2: 2, 3: 3, 4: 4 };

// Doesn't use isQuick, because houseRules.ts imports this file by way of scoring.ts.
const queenActions = (state: Table) => (state.houseRules?.includes('quickGame') ? QUICK_QUEEN_ACTIONS : QUEEN_ACTIONS)[friendsIn(state).length] ?? 1;

// How many actions a player gets in a turn, before any spells.
export const actionsPerTurn = (state: Table, player: Player) =>
  (isTeamGame(state) && isQueen(player) ? queenActions(state) : 1);

// Once a turn, before their action, a player can give a teammate a few things. It doesn't use up the action.
export const GIFT_REAGENTS = 3;
export const GIFT_MANA = 5;

export interface Gift {
  fromId: string;
  toId: string;
  reagents: ReagentBundle;
  mana: number;
}

export const giftSize = ({ reagents }: Pick<Gift, 'reagents'>) => REAGENTS.reduce((sum, reagent: Reagent) => sum + reagents[reagent], 0);

export const cleanGift = (payload: { reagents?: Partial<ReagentBundle>; mana?: number }) => ({
  reagents: { ...noReagents(), ...payload.reagents }, mana: payload.mana ?? 0,
});

// Whether the active player can still give something this turn.
export const canGive = (state: GameState, player: Player) =>
  isTeamGame(state) && !isQueen(player) && !state.hasGiven && !state.hasActed && !state.duel &&
  teammatesOf(state, player).length > 0;
