import React, { useEffect, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import { gainedBetween, tricksAt, type Trick } from '../../profile/growth';
import type { Outfit } from '../../profile/outfit';
import Icon from '../ui/Icon';
import Companion from './Companion';

// Long enough to see it before it shows what it learned.
const FIRST_SHOW_MS = 900;

// A familiar that gained a level in the game that just ended.
const GrownFamiliar: React.FC<{ companion: CompanionInfo; from: number; to: number; outfit?: Outfit }> = ({ companion, from, to, outfit }) => {
  const [show, setShow] = useState<{ trick: Trick; count: number }>();
  useEffect(() => {
    const trick = tricksAt(companion.id, to).pop();
    if (!trick) return;
    const timer = window.setTimeout(() => setShow({ trick, count: 1 }), FIRST_SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [companion.id, to]);
  return (
    <div className="grown-familiar">
      <Companion companion={companion} level={to} outfit={outfit} show={show} />
      <p>
        <strong>{companion.name} reached level {to}</strong>
        {gainedBetween(companion.id, from, to).map(name => <span key={name}><Icon name="unlocked" /> {name}</span>)}
      </p>
    </div>
  );
};

export default GrownFamiliar;
