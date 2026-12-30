import React, { useState } from 'react';
import { potionOf } from '../../potions';
import { painted } from '../ui/painted';
import { useActivePotion } from './activePotion';
import BrewDialog from './BrewDialog';
import './Potions.css';

// The way to the potions, under the cauldron on the join page.
const BrewCorner: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => {
  const [isOpen, setIsOpen] = useState(false);
  const active = useActivePotion();
  return (
    <>
      <button type="button" className="hall-quiet-btn brew-open" onClick={() => setIsOpen(true)}>
        <img src={painted(`potion-${active?.id ?? 'frog'}`)} alt="" />
        <span>Brew a potion{active && <small>{potionOf(active.id)?.name} is working</small>}</span>
      </button>
      {isOpen && <BrewDialog uid={uid} isStill={isStill} onClose={() => setIsOpen(false)} />}
    </>
  );
};

export default BrewCorner;
