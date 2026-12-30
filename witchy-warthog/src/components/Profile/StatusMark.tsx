import React from 'react';
import { useFriendStatus } from '../../profile/playerStatus';
import type { PlayerStatus } from '../../services/playerStatus';
import './StatusMark.css';

const LABELS: Record<PlayerStatus, string> = { game: 'In a game', lobby: 'In a lobby', online: 'Online', offline: 'Offline' };

// Where a friend is right now. Shows nothing until that is known.
const StatusMark: React.FC<{ uid: string }> = ({ uid }) => {
  const whereabouts = useFriendStatus(uid);
  if (!whereabouts) return null;
  return <span className={`status-mark ${whereabouts.status}`}>{LABELS[whereabouts.status]}</span>;
};

export default StatusMark;
