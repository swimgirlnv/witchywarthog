import React from 'react';
import { POTIONS } from '../../potions';
import Tooltip from '../ui/Tooltip';
import { painted } from '../ui/painted';
import '../WizardRoom/WizardRoom.css';
import './Potions.css';

// A bottle of every potion this player has brewed, on the profile page.
const PotionShelf: React.FC<{ potions?: string[] }> = ({ potions = [] }) => {
  const brewed = POTIONS.filter(({ id }) => potions.includes(id));
  if (brewed.length === 0) return null;
  return (
    <section className="hall-panel trophy-shelf potion-shelf">
      <h2>Potions <span className="hall-count">{brewed.length} of {POTIONS.length}</span></h2>
      <ul>
        {brewed.map(({ id, name, effect }) => (
          <li key={id}>
            <Tooltip content={<><strong>{name}</strong><p>{effect}</p></>}>
              <div className="trophy" tabIndex={0} role="group" aria-label={`${name}. ${effect}`}>
                <img src={painted(`potion-${id}`)} alt="" />
                <span className="trophy-plank" />
                <span className="trophy-label" aria-hidden="true"><strong>{name}</strong></span>
              </div>
            </Tooltip>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default PotionShelf;
