import type { Friendship } from '../../services/friends';
import type { GameInvite } from '../../services/gameInvites';

// What the owls carry: invites to a game and friend requests.
export interface Letter {
  // The same letter sent again gets a new key, so that the owl comes again.
  key: string;
  kind: 'game' | 'friend';
  from: string;
  // Only for a game.
  code?: string;
  sentAt: number;
}

export const lettersFor = (uid: string, invites: GameInvite[], friendships: Friendship[]): Letter[] => [
  ...invites.map(({ code, from, createdAt }): Letter => ({ key: `game:${code}:${createdAt}`, kind: 'game', from, code, sentAt: createdAt })),
  ...friendships
    .filter(({ status, requestedBy }) => status === 'pending' && requestedBy !== uid)
    .map(({ requestedBy, createdAt }): Letter => ({ key: `friend:${requestedBy}:${createdAt}`, kind: 'friend', from: requestedBy, sentAt: createdAt })),
].sort((a, b) => a.sentAt - b.sentAt);

// The letter for the next owl. In the middle of an online game nobody is asked to come to another one.
export const nextLetter = (letters: Letter[], asideKeys: string[], isInOnlineGame: boolean): Letter | undefined =>
  letters.find(letter => !asideKeys.includes(letter.key) && !(isInOnlineGame && letter.kind === 'game'));

// An invite is worth nothing once the game has started or closed, or this player is already in it.
export const isOpenInvite = (room: { status?: string; players?: { uid: string }[] } | null, uid: string) =>
  room?.status === 'lobby' && !room.players?.some(player => player.uid === uid);
