import React from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { useFriendStatus } from '../../profile/playerStatus';
import Icon from '../ui/Icon';
import './Watch.css';

const watchPath = (friendId: string, code: string) => `/watch/${friendId}/${code}`;

// The code of the online game that a friend is playing. Null for a game that this player is in too.
export const useWatchableGame = (friendId: string): string | null => {
  const { activeRoomCode } = useGameState();
  const code = useFriendStatus(friendId)?.gameCode;
  return code && code !== activeRoomCode ? code : null;
};

// Shows only while there is something to watch.
const WatchButton: React.FC<{ friendId: string; className?: string }> = ({ friendId, className = 'profile-btn small' }) => {
  const code = useWatchableGame(friendId);
  return code && <Link to={watchPath(friendId, code)} className={`watch-button ${className}`}><Icon name="eye" /> Watch</Link>;
};

export default WatchButton;
