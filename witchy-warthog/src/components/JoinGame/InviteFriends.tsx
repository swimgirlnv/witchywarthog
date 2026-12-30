import React, { useEffect, useState } from 'react';
import { subscribeToFriendships, type Friendship } from '../../services/friends';
import { sendGameInvite } from '../../services/gameInvites';
import type { RoomPlayer } from '../../services/gameRooms';
import { sendOwl } from '../OwlPost/post';
import StatusMark from '../Profile/StatusMark';
import Dialog from '../ui/Dialog';
import { usePlayerNames } from './usePlayerNames';

interface InviteFriendsProps {
  uid: string;
  code: string;
  players: RoomPlayer[];
}

type InviteStatus = 'sending' | 'sent' | 'failed';

const LABELS: Record<InviteStatus, string> = { sending: 'Sending…', sent: '✓ Invited', failed: 'Try again' };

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

  const names = usePlayerNames(friendUids ?? []);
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
        <Dialog title="Invite friends" size="small" behind="village" onClose={() => setIsOpen(false)}>
          <div className="hall hall-parchment lobby-friends">
            {failed && <p className="join-error">Could not load your friends. You can still share the code.</p>}
            {!failed && friendUids?.length === 0 && (
              <p className="public-games-empty">No friends yet.</p>
            )}
            {!failed && friendUids !== null && friendUids.length > 0 && inviteable.length === 0 && (
              <p className="public-games-empty">All your friends are already here.</p>
            )}
            {!failed && inviteable.length > 0 && (
              <ul className="public-games-list">
                {inviteable.map(friendUid => {
                  const status = statuses[friendUid];
                  const friendName = names[friendUid] ?? 'Wizard';
                  return (
                    <li key={friendUid} className="lobby-player-row">
                      <span className="invite-friend">
                        <span className="public-game-host">{friendName}</span>
                        <StatusMark uid={friendUid} />
                      </span>
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={() => handleInvite(friendUid)}
                        // Not disabled, because a disabled button loses the focus, and then Escape doesn't close the window.
                        aria-disabled={status === 'sending' || status === 'sent' || undefined}
                        aria-label={status ? undefined : `Invite ${friendName}`}
                      >
                        {status ? LABELS[status] : 'Invite'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
};

export default InviteFriends;
