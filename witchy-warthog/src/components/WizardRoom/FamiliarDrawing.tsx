import React, { useId } from 'react';
import type { CompanionId } from '../../profile/familiars';
import { Painted, type Box } from '../ui/painted';
import { POSES, type Pose } from './poses';
import './WizardRoom.css';

// These stay out of the painting, because the pupils follow the cursor through --look-x and --look-y, which Companion.tsx sets.
const Eyes: React.FC<Pose['eyes']> = ({ places, iris, lid, isSlit }) => {
  const id = useId();
  return (
    <>
      <g className="familiar-eyes" style={{ '--iris': iris } as React.CSSProperties}>
        {places.map(({ at: [x, y], size: [rx, ry], tilt = 0 }, index) => {
          const upper = `M${-rx} ${ry * 0.15}C${-rx * 0.65} ${-ry * 1.3} ${rx * 0.6} ${-ry * 1.3} ${rx} ${ry * 0.3}`;
          const shape = `${upper}C${rx * 0.5} ${ry * 1.25} ${-rx * 0.6} ${ry * 1.25} ${-rx} ${ry * 0.15}Z`;
          return (
            <g key={x} transform={`translate(${x} ${y}) rotate(${tilt})`}>
              <clipPath id={`${id}${index}`}><path d={shape} /></clipPath>
              <ellipse className="familiar-eye-glow" rx={rx * 1.35} ry={ry * 1.45} />
              <g clipPath={`url(#${id}${index})`}>
                <path className="familiar-iris-edge" d={shape} />
                <ellipse className="familiar-iris" cy={ry * 0.2} rx={rx * 0.9} ry={ry * 0.88} />
                <ellipse className="familiar-iris-light" cy={ry * 0.55} rx={rx * 0.62} ry={ry * 0.42} />
                <g className="familiar-pupil">
                  <ellipse rx={rx * (isSlit ? 0.17 : 0.42)} ry={ry * (isSlit ? 0.86 : 0.62)} />
                  <ellipse className="familiar-shine" cx={rx * -0.3} cy={ry * -0.42} rx={Math.min(rx, ry) * 0.24} ry={Math.min(rx, ry) * 0.2} />
                </g>
                <path className="familiar-lid-shade" d={`${upper}Q0 ${-ry * 0.75} ${-rx} ${ry * 0.15}Z`} />
              </g>
              <path className="familiar-eye-line" strokeWidth={ry * 0.18} d={shape} />
              <path className="familiar-eye-line" strokeWidth={ry * 0.36} d={upper} />
            </g>
          );
        })}
      </g>
      <g className="familiar-lids" stroke={lid}>
        {places.map(({ at: [x, y], size: [rx, ry], tilt = 0 }) => (
          <path key={x} strokeWidth={ry * 0.36} transform={`translate(${x} ${y}) rotate(${tilt})`} d={`M${-rx} 0Q0 ${ry * 1.5} ${rx} ${ry * 0.2}`} />
        ))}
      </g>
    </>
  );
};

// The viewBox of the drawings in art/painted.
const BOX: Box = [-6, -10, 140, 140];

// A tail or wings that sway, a body that breathes and a head that turns.
const FamiliarDrawing: React.FC<{ id: CompanionId }> = ({ id }) => {
  const { limbs, neck, eyes } = POSES[id];
  const paintLimbs = (isInFront: boolean) => limbs.filter(limb => !!limb.isInFront === isInFront).map(({ part, around, swing }) => (
    <Painted key={part} className="familiar-limb" name={`${id}-${part}`} box={BOX} style={{ transformOrigin: around, '--swing': swing } as React.CSSProperties} />
  ));
  return (
    <svg className="familiar-drawing" viewBox={BOX.join(' ')} aria-hidden="true">
      <ellipse className="familiar-shadow" cx="64" cy="119" rx="44" ry="6" />
      {paintLimbs(false)}
      <Painted className="familiar-body" name={`${id}-body`} box={BOX} />
      {paintLimbs(true)}
      <g className="familiar-head" style={{ transformOrigin: neck }}>
        <Painted name={`${id}-head`} box={BOX} />
        <Eyes {...eyes} />
      </g>
    </svg>
  );
};

export default FamiliarDrawing;
