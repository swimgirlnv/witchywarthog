import React from 'react';
import type { Flair } from '../../profile/flair';
import WizardFigure from '../Kingdom/WizardFigure';
import { useWorkingPotion } from '../Potions/activePotion';
import Hexed from '../Potions/Hexed';
import TableFamiliar from './TableFamiliar';

interface Props {
  flair: Flair;
  isAwake: boolean;
  points: number;
}

// Another player's familiar at the table, with whatever potion they drank. Without a familiar, the wizard comes out to show it.
const TableCharacter: React.FC<Props> = ({ flair: { familiar, familiarLevel, outfit, hex }, isAwake, points }) => {
  const hexId = useWorkingPotion(hex)?.id;
  if (familiar) return <TableFamiliar key={familiar.id} familiar={familiar} level={familiarLevel} outfit={outfit} isAwake={isAwake} points={points} hexId={hexId} />;
  return hexId ? <div className="table-familiar table-wizard" aria-hidden="true"><Hexed hexId={hexId}><WizardFigure hexId={hexId} /></Hexed></div> : null;
};

export default TableCharacter;
