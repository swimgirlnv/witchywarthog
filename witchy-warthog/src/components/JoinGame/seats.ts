import type { RoomPlayer } from '../../services/gameRooms';

export interface Seat {
  player: RoomPlayer;
  // The player has just left, and is vanishing in a puff of smoke.
  isLeaving: boolean;
}

export type Seats = (Seat | null)[];

// Everyone keeps their seat when someone else comes or goes. New players take the first free one.
export const takeSeats = (seats: Seats, players: RoomPlayer[]): Seats => {
  const next: Seats = seats.map(seat => {
    if (!seat) return null;
    const player = players.find(({ uid }) => uid === seat.player.uid);
    return player ? { player, isLeaving: false } : { ...seat, isLeaving: true };
  });
  players.forEach(player => {
    if (next.some(seat => seat?.player.uid === player.uid)) return;
    const empty = next.indexOf(null);
    // With nowhere else to sit, take the place of someone who is vanishing.
    const index = empty >= 0 ? empty : next.findIndex(seat => seat?.isLeaving);
    if (index >= 0) next[index] = { player, isLeaving: false };
  });
  return next;
};

export const clearLeavers = (seats: Seats): Seats => seats.map(seat => (seat?.isLeaving ? null : seat));
