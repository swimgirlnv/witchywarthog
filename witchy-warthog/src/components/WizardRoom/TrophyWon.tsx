import React from 'react';
import { collectionOf, type Collection } from '../../profile/collections';
import Relic from './Relic';
import './WizardRoom.css';

// Shown at the moment a collection is finished.
const TrophyWon: React.FC<{ id: Collection['id'] }> = ({ id }) => {
  const { name, description } = collectionOf(id);
  return (
    <div className="trophy-won" role="status">
      <Relic badgeId={id} isEarned />
      <span><strong>New trophy: {name}</strong>{description}</span>
    </div>
  );
};

export default TrophyWon;
