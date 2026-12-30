import React from 'react';
import { usePlayerCard } from '../../profile/hooks';
import { shownTitle } from '../../profile/rewards';
import './Flair.css';

// For places outside a game. In a game, everyone's title comes with useFlair.
const PlayerTitle: React.FC<{ uid: string }> = ({ uid }) => {
  const { card } = usePlayerCard(uid);
  if (!card?.profile) return null;
  return <span className="player-title">{shownTitle(card.profile.title, card.stats)}</span>;
};

export default PlayerTitle;
