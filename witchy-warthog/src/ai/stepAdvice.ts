import type { GameState, ResourceOptions } from '../contexts/GameStateContext';
import { withSeed } from '../random';
import { isInDungeon, isPickingStart, promptFor } from '../spellEffects';
import { adviseTurn } from './advice';
import { answerPrompt, chooseAiBid, chooseResearchedSpell, chooseStart, playerToMove } from './aiPlayer';
import { isWorthDrawing } from './worth';

// What an expert would do next, whatever the game is waiting for.
export type Step =
  | { kind: 'turn'; advice: ReturnType<typeof adviseTurn> }
  | { kind: 'start'; reagents: ResourceOptions }
  | { kind: 'bid'; amount: number | null }
  | { kind: 'dungeon'; draw: boolean }
  | { kind: 'keepSpell'; spellId: string }
  // Several at once, in this order. Empty to cast nothing.
  | { kind: 'cast'; spellIds: string[] }
  | { kind: 'choose'; choiceId?: string; reagents?: ResourceOptions };

// Nothing here is left to chance.
const steady = () => 0.5;

// An expert who answers an open question judges by the settings of the player's own level, so give them the expert's.
const asExpert = (state: GameState): GameState => {
  const { id } = playerToMove(state);
  return { ...state, players: state.players.map(player => (player.id === id ? { ...player, aiDifficulty: 'expert' } : player)) };
};

const spellsToCast = (state: GameState): string[] => {
  const spellIds: string[] = [];
  let current = state;
  for (let question = promptFor(current); question?.prompt.kind === 'cast'; question = promptFor(current)) {
    const { choiceId } = answerPrompt(current, question, 'expert', steady).payload as { choiceId?: string };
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

const nextStep = (state: GameState): Step => {
  const expert = asExpert(state);
  if (state.duel) return { kind: 'bid', amount: chooseAiBid(expert, 'expert', steady) };
  if (isPickingStart(state)) return { kind: 'start', reagents: chooseStart(expert, 'expert', steady) };
  if (state.pendingResearch) return { kind: 'keepSpell', spellId: chooseResearchedSpell(expert, 'expert', steady).payload.spellId as string };
  if (isInDungeon(state)) {
    const player = state.players[state.currentPlayerIndex];
    const isFresh = player.dungeonDrawnThisExpedition.length === 0;
    return { kind: 'dungeon', draw: state.dungeonDeck.length > 0 && (isFresh || isWorthDrawing(player, state.dungeonDeck)) };
  }
  const question = promptFor(expert);
  if (!question) return { kind: 'turn', advice: adviseTurn(state) };
  if (question.prompt.kind === 'cast') return { kind: 'cast', spellIds: spellsToCast(expert) };
  return { kind: 'choose', ...answerPrompt(expert, question, 'expert', steady).payload };
};

// Keeps its own chance, so that asking never changes what the game deals next.
export const adviseStep = (state: GameState): Step => withSeed('advice', () => nextStep(state));

