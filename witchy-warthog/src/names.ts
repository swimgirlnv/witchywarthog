import type { Player } from './contexts/GameStateContext';

// In a game, player.name is the kingdom, or the character for an AI rival. People also have the name from their profile.

// What a player goes by in sentences, such as "Bonk's turn".
export const callName = ({ name, displayName }: Pick<Player, 'name' | 'displayName'>) => displayName || name;
