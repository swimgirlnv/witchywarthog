import React from 'react';
import { Painted, type Box } from '../ui/painted';
import './Merchant.css';

export const BOX: Box = [-6, -4, 84, 78];

// How the part that moves does so.
const MOTIONS: Record<string, string> = {
  teapot: 'rattle', sock: 'twinkle', egg: 'rock', moonlight: 'float', key: 'glance', compass: 'seek', storm: 'float',
  mirror: 'twinkle', hat: 'twinkle', mushrooms: 'float', postcard: 'still', door: 'still', fez: 'flutter',
};

const CurioDrawing: React.FC<{ id: string }> = ({ id }) => (
  <svg className="curio" viewBox={BOX.join(' ')} aria-hidden="true">
    <Painted name={`curio-${id}-still`} box={BOX} />
    <Painted className={`curio-${MOTIONS[id]}`} name={`curio-${id}-moving`} box={BOX} />
  </svg>
);

export default CurioDrawing;
