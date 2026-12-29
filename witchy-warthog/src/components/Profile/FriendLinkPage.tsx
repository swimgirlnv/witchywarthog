import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuthUser } from '../../profile/hooks';
import { findUidByFriendCode } from '../../services/friends';
import { ensureProfile } from '../../services/profiles';
import { friendLinkPath, returnState } from '../../shareLinks';
import { OtherProfile, Page } from './ProfilePage';

type Result = { status: 'loading' | 'missing' | 'failed' } | { status: 'found'; friendUid: string };

const FriendLink: React.FC<{ uid: string; code: string }> = ({ uid, code }) => {
  const [result, setResult] = useState<Result>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    setResult({ status: 'loading' });
    // A brand new player needs a profile before they can send a friend request.
    Promise.all([findUidByFriendCode(code), ensureProfile(uid)])
      .then(([friendUid]) => { if (current) setResult(friendUid ? { status: 'found', friendUid } : { status: 'missing' }); })
      .catch(() => { if (current) setResult({ status: 'failed' }); });
    return () => { current = false; };
  }, [code, uid]);

  if (result.status === 'loading') return <p className="hall-panel">Finding your friend…</p>;
  if (result.status === 'failed') return <p className="hall-panel" role="alert">This friend link could not be opened. Please try again.</p>;
  if (result.status === 'missing') return <p className="hall-panel" role="alert">No player has this friend code. Ask your friend for a new link.</p>;
  if (result.friendUid === uid) {
    return <p className="hall-panel">This is your own friend link. Send it to a friend so they can add you, or <Link to="/profile">go to your profile</Link>.</p>;
  }
  return <OtherProfile uid={result.friendUid} viewerUid={uid} />;
};

const FriendLinkPage: React.FC = () => {
  const user = useAuthUser();
  const { code = '' } = useParams();
  if (user === undefined) return <Page><p className="hall-panel">Checking your sign-in status…</p></Page>;
  if (!user) return <Navigate to="/" replace state={returnState(friendLinkPath(code))} />;
  return <Page><FriendLink uid={user.uid} code={code} /></Page>;
};

export default FriendLinkPage;
