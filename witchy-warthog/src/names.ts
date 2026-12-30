import type { Player } from './contexts/GameStateContext';

// In a game, player.name is the kingdom, or the character for an AI rival. People also have the name from their profile.

export type Named = Pick<Player, 'name' | 'displayName' | 'sharesName'>;

export const ownName = ({ name, displayName }: Named) => displayName || name;

// What a player goes by in sentences, such as "Bonk's turn". When two players have the same name, the kingdom tells them apart.
export const callName = (player: Named) =>
  (player.sharesName ? `${ownName(player)} · ${player.name}` : ownName(player));

// Marks the people whose name someone else in the game has too.
export const markSharedNames = <T extends { name: string; displayName?: string }>(seats: T[]): (T & { sharesName?: true })[] => {
  const plain = (seat: T) => ownName(seat).trim().toLowerCase();
  return seats.map(seat => {
    const isShared = seat.displayName && seats.some(other => other !== seat && plain(other) === plain(seat));
    return isShared ? { ...seat, sharesName: true as const } : seat;
  });
};
