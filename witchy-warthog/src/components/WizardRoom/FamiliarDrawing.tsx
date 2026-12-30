import React from 'react';
import type { CompanionId } from '../../profile/familiars';
import { Painted, type Box } from '../ui/painted';
import './WizardRoom.css';

interface EyesProps {
  y: number;
  // Distance of each eye from the middle.
  gap: number;
  size: number;
  // The iris, and the line of a closed eye.
  color: string;
  lid: string;
}

const EYES: Record<CompanionId, EyesProps> = {
  cat: { y: 46, gap: 14, size: 8, color: '#a6f06a', lid: '#d9c8ff' },
  fox: { y: 47, gap: 15, size: 7, color: '#5fdcff', lid: '#1c0f30' },
  owl: { y: 50, gap: 15, size: 9.5, color: '#62d4ff', lid: '#1c0f30' },
  serpent: { y: 43, gap: 15, size: 8, color: '#ffd23e', lid: '#0f3018' },
  deer: { y: 48, gap: 14.5, size: 8, color: '#ff9be0', lid: '#30103c' },
  wolf: { y: 47, gap: 15, size: 7, color: '#5ff0b0', lid: '#1c0f30' },
  phoenix: { y: 47, gap: 14, size: 8, color: '#7fe0ff', lid: '#3c1008' },
  raven: { y: 45, gap: 14, size: 8.5, color: '#c47aff', lid: '#c9b8f0' },
};

// These stay out of the painting, because the pupils follow the cursor through --look-x and --look-y, which Companion.tsx sets.
const Eyes: React.FC<EyesProps> = ({ y, gap, size, color, lid }) => (
  <>
    <g className="familiar-eyes" style={{ '--iris': color } as React.CSSProperties}>
      {[60 - gap, 60 + gap].map(x => (
        <g key={x}>
          <ellipse className="familiar-socket" cx={x} cy={y} rx={size + 1.6} ry={size * 1.05 + 1.6} />
          <ellipse className="familiar-iris-edge" cx={x} cy={y} rx={size} ry={size * 1.05} />
          <ellipse className="familiar-iris" cx={x} cy={y + size * 0.12} rx={size * 0.86} ry={size * 0.86} />
          <ellipse className="familiar-iris-light" cx={x} cy={y + size * 0.42} rx={size * 0.6} ry={size * 0.46} />
          <g className="familiar-pupil">
            <ellipse cx={x} cy={y} rx={size * 0.42} ry={size * 0.72} fill="#140a20" />
            <circle cx={x + size * 0.32} cy={y - size * 0.4} r={size * 0.27} fill="#fffdf0" />
            <circle cx={x - size * 0.34} cy={y + size * 0.4} r={size * 0.12} fill="#fffdf0" />
          </g>
          <path className="familiar-lid-shade" d={`M${x - size} ${y}Q${x - size} ${y - size * 1.05} ${x} ${y - size * 1.05}T${x + size} ${y}Q${x} ${y - size * 0.75} ${x - size} ${y}`} />
          <path className="familiar-brow" strokeWidth={size * 0.32} d={`M${x - size - 1} ${y - size * 0.35}Q${x} ${y - size * 1.75} ${x + size + 1} ${y - size * 0.35}`} />
        </g>
      ))}
    </g>
    <path className="familiar-lids" stroke={lid} d={[60 - gap, 60 + gap].map(x => `M${x - size} ${y}q${size} ${size} ${size * 2} 0`).join('')} />
  </>
);

const BOX: Box = [-4, -8, 128, 128];

// A tail that sways, a body that breathes and a head that turns.
const FamiliarDrawing: React.FC<{ id: CompanionId }> = ({ id }) => (
  <svg className="familiar-drawing" viewBox={BOX.join(' ')} aria-hidden="true">
    <ellipse className="familiar-shadow" cx="60" cy="113" rx="44" ry="7" />
    <Painted className="familiar-tail" name={`${id}-tail`} box={BOX} />
    <Painted className="familiar-body" name={`${id}-body`} box={BOX} />
    <g className="familiar-head">
      {id === 'phoenix' && <Painted className="flame" name="phoenix-flame" box={BOX} />}
      <Painted name={`${id}-head`} box={BOX} />
      <Eyes {...EYES[id]} />
    </g>
  </svg>
);

export default FamiliarDrawing;
