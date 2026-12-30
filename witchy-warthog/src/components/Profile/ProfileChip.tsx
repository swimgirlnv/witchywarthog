import React from 'react';
import { Link } from 'react-router-dom';
import { useFriendships, useMyProfile, usePlayerCard } from '../../profile/hooks';
import { rankOf, shownAvatar } from '../../profile/rewards';
import { emptyStats } from '../../profile/stats';
import Avatar from './Avatar';
import './Profile.css';

const ProfileChip: React.FC<{ uid: string }> = ({ uid }) => {
  const { profile } = useMyProfile(uid);
  const { card } = usePlayerCard(uid);
  const { friendships } = useFriendships(uid);
  if (!profile) return null;

  const stats = card?.stats ?? emptyStats();
  const rank = rankOf(stats);
  const requests = friendships?.filter(entry => entry.status === 'pending' && entry.requestedBy !== uid).length ?? 0;

  return (
    <Link to="/profile" className="profile-chip">
      <span className="profile-avatar small" aria-hidden="true"><Avatar id={shownAvatar(profile.avatar, stats).id} /></span>
      <span className="profile-chip-text">
        <strong>{profile.displayName}</strong>
        {card && <span>{rank.name}, {rank.renown} Renown</span>}
      </span>
      <span className={`profile-chip-link ${requests > 0 ? 'has-requests' : ''}`}>
        {requests > 0 ? `${requests} friend request${requests === 1 ? '' : 's'}` : 'My profile'}
      </span>
    </Link>
  );
};

export default ProfileChip;
