import React from 'react';
import type { Potion } from '../../potions';
import { painted } from '../ui/painted';
import './Hexed.css';

const HexName: React.FC<{ potion: Potion }> = ({ potion }) => (
  <span className="hex-name"><img src={painted(`potion-${potion.id}`)} alt="Potion:" /> {potion.name}</span>
);

export default HexName;
