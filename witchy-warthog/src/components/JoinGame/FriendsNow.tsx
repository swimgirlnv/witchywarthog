import React from 'react';
import { Link } from 'react-router-dom';
import { useFriendships, usePlayerCard } from '../../profile/hooks';
import { useFriendStatus } from '../../profile/playerStatus';
import { shownAvatar } from '../../profile/rewards';
import { otherMember } from '../../services/friends';
import Avatar from '../Profile/Avatar';
import StatusMark from '../Profile/StatusMark';
import WatchButton from '../Watch/WatchButton';

const Friend: React.FC<{ uid: string }> = ({ uid }) => {
  const { card } = usePlayerCard(uid);
  const status = useFriendStatus(uid)?.status;
  if (!card || !status || status === 'offline') return null;
  return (
    <li className={`friend-here ${status}`}>
      <Link to={`/profile/${uid}`}>
        <span className="profile-avatar small" aria-hidden="true"><Avatar id={shownAvatar(card.profile?.avatar ?? '', card.stats).id} /></span>
        <span className="friend-here-name"><strong>{card.profile?.displayName ?? 'Wizard'}</strong><StatusMark uid={uid} /></span>
      </Link>
      <WatchButton friendId={uid} className="hall-btn quiet" />
    </li>
  );
};

// The friends who are here right now, along the bottom of the join page.
const FriendsNow: React.FC<{ uid: string }> = ({ uid }) => {
  const { friendships } = useFriendships(uid);
  const friends = friendships?.filter(({ status }) => status === 'accepted').map(entry => otherMember(entry, uid));
  return (
    <section className="friends-now" aria-labelledby="friends-now-heading">
      <h2 id="friends-now-heading">Friends</h2>
      {friends && friends.length > 0 && <ul>{friends.map(id => <Friend key={id} uid={id} />)}</ul>}
      {/* Hidden by the stylesheet while a friend is listed, because only the friends themselves know if they are here. */}
      {friends && <p className="friends-away">{friends.length > 0 ? 'Nobody is online right now' : 'No friends yet'}</p>}
      <Link to="/profile" className="friends-all">{friends?.length === 0 ? 'Add a friend' : 'All friends'}</Link>
    </section>
  );
};

export default FriendsNow;
