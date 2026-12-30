import React from 'react';
import { useFriendships, usePlayerCard } from '../../profile/hooks';
import { otherMember } from '../../services/friends';
import { dailyDayOf } from '../../services/soloShare';
import WatchButton, { useWatchableGame } from './WatchButton';

const PlayingFriend: React.FC<{ uid: string }> = ({ uid }) => {
  const { card } = usePlayerCard(uid);
  const code = useWatchableGame(uid);
  if (!card) return null;
  return (
    <section className="hall-return" aria-label="A friend's game">
      <p>{card.profile?.displayName ?? 'Your friend'} {code && dailyDayOf(code) ? 'is playing the daily challenge' : 'is in a game'}</p>
      <WatchButton friendId={uid} className="hall-btn" />
    </section>
  );
};

const Friend: React.FC<{ uid: string }> = ({ uid }) => (useWatchableGame(uid) ? <PlayingFriend uid={uid} /> : null);

// The friends whose games can be watched right now.
const FriendsPlaying: React.FC<{ uid: string }> = ({ uid }) => {
  const { friendships } = useFriendships(uid);
  return <>{friendships?.filter(({ status }) => status === 'accepted').map(entry => otherMember(entry, uid)).map(id => <Friend key={id} uid={id} />)}</>;
};

export default FriendsPlaying;
