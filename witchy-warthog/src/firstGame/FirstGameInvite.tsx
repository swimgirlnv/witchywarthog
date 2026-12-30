import React from 'react';
import { Link } from 'react-router-dom';
import { hasPlayedFirstGame } from '../contexts/GameStateContext';
import { usePlayerCard } from '../profile/hooks';

// On the join page, for players who haven't finished any game yet.
const FirstGameInvite: React.FC<{ uid: string }> = ({ uid }) => {
  const { card } = usePlayerCard(uid);
  if (!card || card.stats.online.played + card.stats.solo.played > 0 || hasPlayedFirstGame()) return null;
  return (
    <section className="hall-return" aria-label="Your first game">
      <p>New to the coven? Pip wants to play!</p>
      <Link to="/first-game" className="hall-btn">Play your first game</Link>
    </section>
  );
};

export default FirstGameInvite;
