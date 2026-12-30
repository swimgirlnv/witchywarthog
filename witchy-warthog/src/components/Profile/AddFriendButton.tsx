import React from 'react';
import { useFriendships, useRequest } from '../../profile/hooks';
import { acceptFriendRequest, otherMember, sendFriendRequest } from '../../services/friends';
import { sendOwl } from '../OwlPost/post';
import StatusMark from './StatusMark';
import WatchButton from '../Watch/WatchButton';
import './Profile.css';

interface Props {
  uid: string;
  otherUid: string;
  // In a lobby everyone can see that already.
  showStatus?: boolean;
}

const AddFriendButton: React.FC<Props> = ({ uid, otherUid, showStatus = false }) => {
  const { friendships } = useFriendships(uid);
  const { busy, error, run } = useRequest();

  // Also the case when friends can't be loaded.
  if (!friendships) return null;
  const friendship = friendships.find(entry => otherMember(entry, uid) === otherUid);

  if (friendship?.status === 'accepted') {
    return <span className="friend-now"><span className="friend-state">Friend</span>{showStatus && <><StatusMark uid={otherUid} /><WatchButton friendId={otherUid} /></>}</span>;
  }
  if (friendship?.requestedBy === uid) return <span className="friend-state">Request sent</span>;

  const handleClick = async () => {
    if (friendship) await run(() => acceptFriendRequest(uid, otherUid), 'Could not accept.');
    else if (await run(() => sendFriendRequest(uid, otherUid), 'Could not send.')) sendOwl();
  };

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
