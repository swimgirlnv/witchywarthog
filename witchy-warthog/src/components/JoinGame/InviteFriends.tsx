import React, { useEffect, useState } from 'react';
import { subscribeToFriendships, type Friendship } from '../../services/friends';
import { sendGameInvite } from '../../services/gameInvites';
import type { RoomPlayer } from '../../services/gameRooms';
import { flairOf } from '../../profile/flair';
import { usePlayerCard } from '../../profile/hooks';
import { shownAvatar } from '../../profile/rewards';
import { sendOwl } from '../OwlPost/post';
import Hexed from '../Potions/Hexed';
import { useWorkingPotion } from '../Potions/activePotion';
import Avatar from '../Profile/Avatar';
import StatusMark from '../Profile/StatusMark';
import Dialog from '../ui/Dialog';
import Companion from '../WizardRoom/Companion';

interface InviteFriendsProps {
  uid: string;
  code: string;
  players: RoomPlayer[];
}

type InviteStatus = 'sending' | 'sent' | 'failed';

const LABELS: Record<InviteStatus, string> = { sending: 'Sending…', sent: '✓ Invited', failed: 'Try again' };

// Their familiar hops when they are invited.
const FriendCard: React.FC<{ uid: string; status?: InviteStatus; onInvite: () => void }> = ({ uid, status, onInvite }) => {
  const { card } = usePlayerCard(uid);
  const name = card?.profile?.displayName ?? 'Wizard';
  const flair = card?.profile && flairOf(card.profile, card.stats);
  const hex = useWorkingPotion(flair?.hex);
  return (
    <li className="invite-card">
      <span className="profile-avatar" aria-hidden="true">{card && <Avatar id={shownAvatar(card.profile?.avatar ?? '', card.stats).id} />}</span>
      <span className="invite-friend">
        <span className="public-game-host">{name}</span>
        <StatusMark uid={uid} />
        <button
          type="button"
          className="copy-btn"
          onClick={onInvite}
          // Not disabled, because a disabled button loses the focus, and then Escape doesn't close the window.
          aria-disabled={status === 'sending' || status === 'sent' || undefined}
          aria-label={status ? undefined : `Invite ${name}`}
        >
          {status ? LABELS[status] : 'Invite'}
        </button>
      </span>
      {flair?.familiar && (
        <span className="table-familiar">
          <Hexed hexId={hex?.id} isFamiliar>
            <Companion companion={flair.familiar} level={flair.familiarLevel} outfit={flair.outfit} cheers={status === 'sent' ? 1 : 0} isStill />
          </Hexed>
        </span>
      )}
    </li>
  );
};

// A button beside the game code. The friends open in a window, and stay marked as invited after it is closed.
const InviteFriends: React.FC<InviteFriendsProps> = ({ uid, code, players }) => {
  const [friendUids, setFriendUids] = useState<string[] | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, InviteStatus>>({});

  useEffect(() => {
    return subscribeToFriendships(
      uid,
      (friendships: Friendship[]) => {
        setFailed(false);
        setFriendUids(friendships
          .filter(friendship => friendship.status === 'accepted')
          .map(friendship => friendship.members.find(member => member !== uid)!));
      },
      () => setFailed(true),
    );
  }, [uid]);

  const inviteable = (friendUids ?? []).filter(friendUid => !players.some(player => player.uid === friendUid));

  // Someone who joined and then left can be invited again.
  const playerKey = players.map(player => player.uid).join();
  useEffect(() => {
    setStatuses(current => Object.fromEntries(
      Object.entries(current).filter(([friendUid]) => !playerKey.split(',').includes(friendUid)),
    ));
  }, [playerKey]);

  const handleInvite = async (friendUid: string) => {
    if (statuses[friendUid] === 'sending' || statuses[friendUid] === 'sent') return;
    setStatuses(current => ({ ...current, [friendUid]: 'sending' }));
    try {
      await sendGameInvite(code, uid, friendUid);
      setStatuses(current => ({ ...current, [friendUid]: 'sent' }));
      sendOwl();
    } catch {
      setStatuses(current => ({ ...current, [friendUid]: 'failed' }));
    }
  };

  return (
    <>
      <button type="button" className="copy-btn" aria-haspopup="dialog" onClick={() => setIsOpen(true)}>Invite friends</button>
      {isOpen && (
        <Dialog title="Invite friends" size="medium" tone="circle" behind="village" onClose={() => setIsOpen(false)}>
          <div className="hall lobby-friends">
            {failed && <p className="join-error">Could not load your friends. You can still share the code.</p>}
            {!failed && friendUids?.length === 0 && (
              <p className="public-games-empty">No friends yet.</p>
            )}
            {!failed && friendUids !== null && friendUids.length > 0 && inviteable.length === 0 && (
              <p className="public-games-empty">All your friends are already here.</p>
            )}
            {!failed && inviteable.length > 0 && (
              <ul>
                {inviteable.map(friendUid => (
                  <FriendCard key={friendUid} uid={friendUid} status={statuses[friendUid]} onInvite={() => handleInvite(friendUid)} />
                ))}
              </ul>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
};

export default InviteFriends;
