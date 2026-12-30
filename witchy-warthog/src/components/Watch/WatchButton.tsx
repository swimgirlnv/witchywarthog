import React from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { dailyDayOf } from '../../services/soloShare';
import { useDailyEntry, useToday } from '../Daily/hooks';
import { useFriendStatus } from '../../profile/playerStatus';
import Icon from '../ui/Icon';
import './Watch.css';

const watchPath = (friendId: string, code: string) => `/watch/${friendId}/${code}`;

// The code of the game that a friend is playing. Null for a game that this player is in too.
export const useWatchableGame = (friendId: string): string | null => {
  const { activeRoomCode } = useGameState();
  const code = useFriendStatus(friendId)?.gameCode;
  return code && code !== activeRoomCode ? code : null;
};

// Everyone gets the same cards in a daily challenge, so it can be watched only by those who have finished it themselves.
// firestore.rules checks this too.
const WatchDaily: React.FC<{ day: string; className: string; children: React.ReactNode }> = ({ day, className, children }) => {
  const uid = useAuthUser()?.uid ?? null;
  const today = useToday();
  const { entry } = useDailyEntry(day, uid);
  if (entry === undefined) return null;
  if (entry?.finishedAt) return <>{children}</>;
  return day === today ? <Link to="/daily" className={`watch-button ${className}`}>Play the daily first</Link> : null;
};

// Shows only while there is something to watch.
const WatchButton: React.FC<{ friendId: string; className?: string }> = ({ friendId, className = 'profile-btn small' }) => {
  const code = useWatchableGame(friendId);
  if (!code) return null;
  const day = dailyDayOf(code);
  const link = <Link to={watchPath(friendId, code)} className={`watch-button ${className}`}><Icon name="eye" /> Watch</Link>;
  return day ? <WatchDaily day={day} className={className}>{link}</WatchDaily> : link;
};

export default WatchButton;
