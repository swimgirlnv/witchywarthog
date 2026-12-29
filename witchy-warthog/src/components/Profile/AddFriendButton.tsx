import React from 'react';
import { useFriendships, useRequest } from '../../profile/hooks';
import { acceptFriendRequest, otherMember, sendFriendRequest } from '../../services/friends';
import './Profile.css';

interface Props {
  uid: string;
  otherUid: string;
}

const AddFriendButton: React.FC<Props> = ({ uid, otherUid }) => {
  const { friendships } = useFriendships(uid);
  const { busy, error, run } = useRequest();

  // Also the case when friends can't be loaded.
  if (!friendships) return null;
  const friendship = friendships.find(entry => otherMember(entry, uid) === otherUid);

  if (friendship?.status === 'accepted') return <span className="friend-state">Friend</span>;
  if (friendship?.requestedBy === uid) return <span className="friend-state">Request sent</span>;

  const handleClick = () => friendship
    ? run(() => acceptFriendRequest(uid, otherUid), 'Could not accept.')
    : run(() => sendFriendRequest(uid, otherUid), 'Could not send.');

  return (
    <>
      <button type="button" className="profile-btn small" onClick={handleClick} disabled={busy}>
        {friendship ? 'Accept friend request' : 'Add friend'}
      </button>
      {error && <span className="friend-state" role="alert">{error}</span>}
    </>
  );
};

export default AddFriendButton;
