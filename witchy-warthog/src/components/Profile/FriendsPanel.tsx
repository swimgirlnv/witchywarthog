import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFriendships, usePlayerCard, useRequest } from '../../profile/hooks';
import { sendOwl } from '../OwlPost/post';
import ShareLinkButton from '../ShareLinkButton';
import { friendLinkPath } from '../../shareLinks';
import { rankOf, shownAvatar } from '../../profile/rewards';
import Avatar from './Avatar';
import StatusMark from './StatusMark';
import WatchButton from '../Watch/WatchButton';
import {
  acceptFriendRequest, findUidByFriendCode, otherMember, removeFriendship, sendFriendRequest, type Friendship,
} from '../../services/friends';

const FriendRow: React.FC<{ uid: string; friendship: Friendship }> = ({ uid, friendship }) => {
  const friendUid = otherMember(friendship, uid);
  const { card } = usePlayerCard(friendUid);
  const { busy, error, run } = useRequest();
  const isPending = friendship.status === 'pending';
  const isIncoming = isPending && friendship.requestedBy !== uid;
  const removeLabel = isIncoming ? 'Decline' : isPending ? 'Cancel request' : 'Remove';

  return (
    <li className="lobby-player-row friend-row">
      <Link to={`/profile/${friendUid}`} className="friend-link">
        <span className="profile-avatar small" aria-hidden="true">{card ? <Avatar id={shownAvatar(card.profile?.avatar ?? '', card.stats).id} /> : '…'}</span>
        <span className="profile-chip-text">
          <strong>{card ? card.profile?.displayName ?? 'Unknown player' : 'Loading…'}</strong>
          <span>{isIncoming ? 'Wants to be friends' : isPending ? 'Request sent' : card && rankOf(card.stats).name}</span>
          {!isPending && <StatusMark uid={friendUid} />}
        </span>
      </Link>
      <span className="profile-actions">
        {error && <span role="alert">{error}</span>}
        {!isPending && <WatchButton friendId={friendUid} />}
        {isIncoming && (
          <button type="button" className="profile-btn small" disabled={busy} onClick={() => run(() => acceptFriendRequest(uid, friendUid), 'Could not accept.')}>
            Accept
          </button>
        )}
        <button type="button" className="profile-btn small plain" disabled={busy} onClick={() => run(() => removeFriendship(uid, friendUid), 'That did not work.')}>
          {removeLabel}
        </button>
      </span>
    </li>
  );
};

const FriendsPanel: React.FC<{ uid: string; friendCode: string }> = ({ uid, friendCode }) => {
  const { friendships, failed } = useFriendships(uid);
  const [codeInput, setCodeInput] = useState('');
  const [notice, setNotice] = useState('');
  const { busy, error, setError, run } = useRequest();

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice('');
    let problem = '';
    const isDone = await run(async () => {
      const otherUid = await findUidByFriendCode(codeInput);
      const existing = friendships?.find(entry => otherMember(entry, uid) === otherUid);
      if (!otherUid) problem = 'No player has that code. Check it and try again.';
      else if (otherUid === uid) problem = 'That is your own code. Send it to a friend instead.';
      else if (existing) problem = 'That player is already in your list.';
      else await sendFriendRequest(uid, otherUid);
    }, 'Could not send the request. Please try again.');
    if (problem) setError(problem);
    else if (isDone) {
      setCodeInput('');
      setNotice('Friend request sent.');
      sendOwl();
    }
  };

  // Requests waiting for an answer come first, then friends, then requests this player sent.
  const order = (entry: Friendship) => (entry.status === 'accepted' ? 1 : entry.requestedBy === uid ? 2 : 0);
  const sorted = [...(friendships ?? [])].sort((a, b) => order(a) - order(b) || a.createdAt - b.createdAt);

  return (
    <section className="hall-panel friends-panel">
      <h2>Friends</h2>
      <div className="friend-code-row">
        <p>Your friend code <strong className="friend-code">{friendCode}</strong></p>
        <ShareLinkButton path={friendLinkPath(friendCode)} title="Add me on Witchy Warthog" />
      </div>
      <form className="hall-code" onSubmit={handleAdd}>
        <label htmlFor="friend-code">Add a friend by their code</label>
        <div className="hall-code-row">
          <input
            id="friend-code"
            type="text"
            placeholder="Friend's code"
            value={codeInput}
            onChange={event => setCodeInput(event.target.value.toUpperCase())}
            maxLength={12}
            autoComplete="off"
            spellCheck={false}
            required
          />
          <button className="hall-btn" type="submit" disabled={busy || !friendships}>Add</button>
        </div>
      </form>
      {error && <p className="join-error" role="alert">{error}</p>}
      {notice && <p className="profile-note" role="status">{notice}</p>}
      {failed && <p className="join-error" role="alert">Your friends could not be loaded.</p>}
      {friendships?.length === 0 && <p className="lobby-waiting-slot">No friends here yet.</p>}
      <ul className="lobby-player-list">
        {sorted.map(entry => <FriendRow key={entry.members.join()} uid={uid} friendship={entry} />)}
      </ul>
    </section>
  );
};

export default FriendsPanel;
