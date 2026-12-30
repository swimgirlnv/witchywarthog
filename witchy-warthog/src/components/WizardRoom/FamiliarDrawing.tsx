import React, { useId } from 'react';
import type { CompanionId } from '../../profile/familiars';
import { MAX_LEVEL, stageAt } from '../../profile/growth';
import { PLAIN_COAT, type Outfit } from '../../profile/outfit';
import { Painted, type Box } from '../ui/painted';
import { Garment, Specs } from './Clothes';
import { FITS } from './fits';
import { POSES, type Pose } from './poses';
import './WizardRoom.css';

// The dark line around an eye, drawn out to a point at both corners.
const socket = (rx: number, ry: number) =>
  `M${-1.75 * rx} ${-0.6 * ry}C${-0.9 * rx} ${-1.7 * ry} ${0.5 * rx} ${-1.8 * ry} ${1.15 * rx} ${-0.4 * ry}Q${1.45 * rx} ${0.5 * ry} ${1.8 * rx} ${1.45 * ry}`
  + `Q${0.9 * rx} ${1.4 * ry} ${-0.1 * rx} ${1.3 * ry}Q${-rx} ${0.8 * ry} ${-1.75 * rx} ${-0.6 * ry}Z`;
const almond = (rx: number, ry: number) =>
  `M${-rx} ${-0.45 * ry}C${-0.5 * rx} ${-1.25 * ry} ${0.5 * rx} ${-1.2 * ry} ${0.9 * rx} ${-0.2 * ry}Q${1.1 * rx} ${0.4 * ry} ${rx} ${0.85 * ry}`
  + `Q${0.2 * rx} ${1.15 * ry} ${-0.4 * rx} ${0.75 * ry}Q${-0.9 * rx} ${0.35 * ry} ${-rx} ${-0.45 * ry}Z`;
const circle = (r: number) => `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`;

// These stay out of the painting, because their light follows the cursor through --look-x and --look-y, which Companion.tsx sets.
const Eyes: React.FC<Pose['eyes'] & { scale: number }> = ({ places, iris, lid, look, scale }) => {
  const id = useId();
  return (
    <>
      <g className="familiar-eyes" style={{ '--iris': iris } as React.CSSProperties}>
        {places.map(({ at: [x, y], size: [rx, ry], tilt = 0, isMirrored }, index) => {
          const side = isMirrored ? -rx : rx;
          const shape = look === 'round' ? circle(rx) : almond(side, ry);
          return (
            <g key={x} transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`} style={{ '--roam': `${rx * 0.36}px` } as React.CSSProperties}>
              <clipPath id={`${id}${index}`}><path d={shape} /></clipPath>
              <path className="familiar-socket" d={look === 'round' ? circle(rx * 1.6) : socket(side, ry)} />
              <path className="familiar-eye-glow" strokeWidth={ry * 0.5} d={shape} />
              <g clipPath={`url(#${id}${index})`}>
                <path className="familiar-iris" d={shape} />
                <ellipse className="familiar-iris-light" cy={ry * 0.5} rx={rx * 0.8} ry={ry * 0.55} />
                <g className="familiar-pupil">
                  {look === 'slit' ? (
                    <>
                      <ellipse className="familiar-slit" rx={rx * 0.17} ry={ry * 0.86} />
                      <ellipse className="familiar-core" cx={rx * -0.32} cy={ry * -0.4} rx={ry * 0.24} ry={ry * 0.2} />
                    </>
                  ) : <><ellipse className="familiar-halo" rx={ry * 0.8} ry={ry * 0.75} /><ellipse className="familiar-core" rx={ry * 0.5} ry={ry * 0.48} /></>}
                </g>
              </g>
            </g>
          );
        })}
      </g>
      <g className="familiar-lids" stroke={lid}>
        {places.map(({ at: [x, y], size: [rx, ry], tilt = 0 }) => (
          <path key={x} strokeWidth={Math.max(0.9, ry * 0.4)} transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`} d={`M${-rx * 1.3} 0Q0 ${ry * 1.5} ${rx * 1.3} ${ry * 0.2}`} />
        ))}
      </g>
    </>
  );
};

// The viewBox of the drawings in art/painted.
const BOX: Box = [-6, -10, 140, 140];

const GROWN_LEVEL = 6;

// Where its feet are, so that a small one sits on the cushion too.
const FEET = [64, 119];

// Grows around a point such as '78px 36px'.
const scaleAround = (point: string, scale: number) => {
  const [x, y] = point.split(' ').map(parseFloat);
  return `translate(${x} ${y}) scale(${scale}) translate(${-x} ${-y})`;
};

// A tail or wings that sway, a body that breathes and a head that turns.
const FamiliarDrawing: React.FC<{ id: CompanionId; level?: number; outfit?: Outfit }> = ({ id, level = GROWN_LEVEL, outfit = {} }) => {
  const stage = stageAt(level);
  const { limbs, neck, eyes } = POSES[id];
  const coat = level >= MAX_LEVEL && outfit.coat !== PLAIN_COAT ? `${id}-legend` : id;
  const paintLimbs = (isInFront: boolean) => limbs.filter(limb => !!limb.isInFront === isInFront).map(({ part, around, swing }) => (
    <g key={part} transform={scaleAround(around, stage.limbs)}>
      <Painted className="familiar-limb" name={`${coat}-${part}`} box={BOX} style={{ transformOrigin: around, '--swing': swing } as React.CSSProperties} />
    </g>
  ));
  // Breathes along with the body. The head of a young one is bigger, so its scarf is too.
  const scarf = <g className="familiar-body">{outfit.neck && <Garment familiar={id} slot="neck" id={outfit.neck} scale={(1 + stage.head) / 2} />}</g>;
  return (
    <svg className="familiar-drawing" viewBox={BOX.join(' ')} aria-hidden="true">
      <g transform={scaleAround(FEET.join(' '), stage.size)}>
        <ellipse className="familiar-shadow" cx={FEET[0]} cy={FEET[1]} rx="44" ry="6" />
        {paintLimbs(false)}
        <Painted className="familiar-body" name={`${coat}-body`} box={BOX} />
        {paintLimbs(true)}
        {!FITS[id].neck.isInFront && scarf}
        <g transform={scaleAround(neck, stage.head)}>
          <g className="familiar-head" style={{ transformOrigin: neck }}>
            <Painted name={`${coat}-head`} box={BOX} />
            <Eyes {...eyes} scale={stage.eyes} />
            {outfit.specs && <Specs id={outfit.specs} fit={FITS[id].specs} scale={(1 + stage.eyes) / 2} />}
            {outfit.hat && <Garment familiar={id} slot="hat" id={outfit.hat} />}
          </g>
        </g>
        {FITS[id].neck.isInFront && scarf}
      </g>
    </svg>
  );
};

export default FamiliarDrawing;
