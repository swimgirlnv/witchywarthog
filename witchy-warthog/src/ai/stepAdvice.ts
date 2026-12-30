import type { GameState, ResourceOptions } from '../contexts/GameStateContext';
import { withSeed } from '../random';
import { isInDungeon, isPickingStart, promptFor } from '../spellEffects';
import { adviseAnswer, adviseDungeon, adviseSpell, adviseTurn, reasonsFor, type Advice, type Reason } from './advice';
import { chooseAiBid, chooseStart, estimateTurnsLeft, hideDecks, playerToMove } from './aiPlayer';

// What an expert would do next, whatever the game is waiting for.
export type Step =
  | { kind: 'turn'; advice: Advice; reasons: Reason[] }
  | { kind: 'start'; reagents: ResourceOptions }
  | { kind: 'bid'; amount: number | null }
  | { kind: 'dungeon'; draw: boolean }
  | { kind: 'keepSpell'; spellId: string }
  // Several at once, in this order. Empty to cast nothing.
  | { kind: 'cast'; spellIds: string[] }
  | { kind: 'choose'; choiceId?: string; reagents?: ResourceOptions };

// Nothing here is left to chance.
const steady = () => 0.5;

// Bids are judged by the settings of the player's own level, so give them the expert's.
const asExpert = (state: GameState): GameState => {
  const { id } = playerToMove(state);
  return { ...state, players: state.players.map(player => (player.id === id ? { ...player, aiDifficulty: 'expert' } : player)) };
};

const spellsToCast = (state: GameState): string[] => {
  const spellIds: string[] = [];
  let current = state;
  for (let question = promptFor(current); question?.prompt.kind === 'cast'; question = promptFor(current)) {
    const choiceId = adviseAnswer(current)[0]?.payload.choiceId;
    const player = current.players[current.currentPlayerIndex];
    const spell = player.spells.find(card => card.id === choiceId);
    if (!spell) break;
    spellIds.push(spell.id);
    if (!question.prompt.many) break;
    // Pays for it, and leaves what it does for later. Only the question about the rest matters here.
    const resources = { ...player.resources };
    (Object.keys(spell.cost) as (keyof ResourceOptions)[]).forEach(reagent => { resources[reagent] -= spell.cost[reagent]; });
    const spells = player.spells.map(card => (card === spell ? { ...card, isCast: true } : card));
    current = { ...current, players: current.players.map(other => (other === player ? { ...player, resources, spells } : other)) };
  }
  return spellIds;
};

const nextStep = (state: GameState): Step | null => {
  if (state.duel) return { kind: 'bid', amount: chooseAiBid(asExpert(state), 'expert', steady) };
  if (isPickingStart(state)) return { kind: 'start', reagents: chooseStart(asExpert(state), 'expert', steady) };
  if (state.pendingResearch) return { kind: 'keepSpell', spellId: adviseSpell(state)[0].spell.id };
  if (isInDungeon(state)) {
    const isFresh = state.players[state.currentPlayerIndex].dungeonDrawnThisExpedition.length === 0;
    return { kind: 'dungeon', draw: state.dungeonDeck.length > 0 && (isFresh || adviseDungeon(state) > 0) };
  }
  const question = promptFor(state);
  if (question?.prompt.kind === 'cast') return { kind: 'cast', spellIds: spellsToCast(state) };
  if (question) return { kind: 'choose', ...adviseAnswer(state)[0]?.payload };
  const advice = adviseTurn(state);
  // Compared with doing nothing.
  return advice && { kind: 'turn', advice, reasons: reasonsFor(advice.after, hideDecks(state, 'expert'), estimateTurnsLeft(state) - 1) };
};

// Keeps its own chance, so that asking never changes what the game deals next.
export const adviseStep = (state: GameState): Step | null => withSeed('advice', () => nextStep(state));

