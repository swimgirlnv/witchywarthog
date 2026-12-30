import type { GameState } from '../contexts/GameStateContext';

// A saved game is about 90 KB, nearly all of it cards that are the same on every turn. A replay keeps each card once
// and every turn only points to it.

const isCard = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && 'id' in value && ('image' in value || 'gather' in value || 'points' in value);

// Adds the cards it hasn't seen yet to the given list.
export const packState = (state: GameState, cards: string[]): string => {
  const places = new Map(cards.map((card, index) => [card, index]));
  return JSON.stringify(state, (_, value) => {
    if (!isCard(value)) return value;
    const card = JSON.stringify(value);
    if (!places.has(card)) places.set(card, cards.push(card) - 1);
    return { $: places.get(card) };
  });
};

export const unpackState = (packed: string, cards: string[]): GameState =>
  JSON.parse(packed, (_, value) => (value && typeof value === 'object' && '$' in value ? JSON.parse(cards[value.$]) : value));
