import React from 'react';
import { Painted, type Box } from '../ui/painted';
import './Merchant.css';

export const BOX: Box = [-6, -4, 84, 78];

// How the part that moves does so.
const MOTIONS: Record<string, string> = {
  teapot: 'rattle', sock: 'twinkle', egg: 'rock', moonlight: 'float', key: 'glance', compass: 'seek', storm: 'float',
  mirror: 'twinkle', hat: 'twinkle', mushrooms: 'float', postcard: 'still', door: 'still', fez: 'flutter',
  crown: 'twinkle', stars: 'still',
};

// Where the nine stars sit on the glass hat, from the brim up.
const STAR_PLACES = [[24, 53], [36, 55], [48, 53], [29, 43], [43, 43], [35, 33], [41, 23], [34, 14], [42, 7]];
const STAR_SIZE = 12;

interface CurioDrawingProps {
  id: string;
  // Only shown on the hat: which of its stars are back.
  stars?: boolean[];
}

const CurioDrawing: React.FC<CurioDrawingProps> = ({ id, stars = [] }) => (
  <svg className="curio" viewBox={BOX.join(' ')} aria-hidden="true">
    <Painted name={`curio-${id}-still`} box={BOX} />
    {id === 'stars' && STAR_PLACES.map(([x, y], index) => stars[index] && (
      <Painted key={index} className="curio-star" style={{ animationDelay: `${-0.7 * index}s` }} name="story-star" box={[x - STAR_SIZE / 2, y - STAR_SIZE / 2, STAR_SIZE, STAR_SIZE]} />
    ))}
    <Painted className={`curio-${MOTIONS[id] ?? 'twinkle'}`} name={`curio-${id}-moving`} box={BOX} />
  </svg>
);

export default CurioDrawing;
