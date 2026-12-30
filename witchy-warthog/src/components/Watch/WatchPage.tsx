import React from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser, useMyProfile } from '../../profile/hooks';
import GameChat from '../Chat/GameChat';
import { FlairProvider } from '../Flair/FlairContext';
import WatchBoard from './WatchBoard';
import WatchProvider from './WatchProvider';

// The chat opens together with the game, once the server knows that this person is watching.
const WatchChat: React.FC = () => {
  const { roomStatus } = useGameState();
  return roomStatus === 'live' || roomStatus === 'reconnecting' ? <GameChat /> : null;
};

// Opened from a friend's status while they are in an online game.
const WatchPage: React.FC = () => {
  const { friendId = '', code = '' } = useParams();
  const user = useAuthUser();
  const { profile } = useMyProfile(user?.uid ?? null);
  if (user === null) return <Navigate to="/" replace />;
  if (!user || !profile) return null;

  return (
    <WatchProvider key={`${code} ${friendId}`} code={code} uid={user.uid} friendId={friendId} name={profile.displayName}>
      <FlairProvider>
        <WatchBoard friendId={friendId} />
        <WatchChat />
      </FlairProvider>
    </WatchProvider>
  );
};

export default WatchPage;
