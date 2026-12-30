import React from 'react';
import type { CompanionId } from '../../profile/familiars';
import type { Wearable } from '../../profile/outfit';
import { Painted, type Box } from '../ui/painted';
import { FITS, FLAT_SPECS, type SpecsFit } from './fits';

// The viewBox of art/painted/wear.svg and wear-lens.svg, and where things are in it.
const BOX: Box = [0, 0, 64, 64];
const ANCHORS = { hat: [32, 52], neck: [32, 20] };
const WIDTHS = { hat: 52, neck: 56 };
const LENS_RADIUS = 22;

export const Garment: React.FC<{ familiar: CompanionId; slot: 'hat' | 'neck'; id: string; scale?: number }> = ({ familiar, slot, id, scale = 1 }) => {
  const { at: [x, y], width, tilt = 0 } = FITS[familiar][slot];
  const [left, top] = ANCHORS[slot];
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${(scale * width) / WIDTHS[slot]}) translate(${-left} ${-top})`}>
      <Painted name={`wear-${id}`} box={BOX} />
    </g>
  );
};

// The bars are lines, because they are different on every face.
const BARS: Record<string, string> = { round: '#e8a83c', hearts: '#e8447c', stars: '#f0a838', goggles: '#8c4c28', shades: '#2c2448' };

export const Specs: React.FC<{ id: string; fit: SpecsFit; scale?: number }> = ({ id, fit: { lenses, arms, bridge }, scale = 1 }) => {
  const isMonocle = id === 'monocle';
  const thick = (lenses[0].radius / 6) * (id === 'goggles' ? 1.9 : 1);
  const { at: [chainX, chainY], radius } = lenses[0];
  const bars = isMonocle ? `M${chainX} ${chainY + radius * scale * 1.05}q${-radius * 0.3} ${radius * 1.4} ${-radius * 1.5} ${radius * 1.3}` : `${arms}${bridge}`;
  return (
    <>
      <path className="familiar-bar ink" strokeWidth={thick * 1.7} d={bars} />
      <path className="familiar-bar" stroke={BARS[id] ?? '#e8a83c'} strokeWidth={thick * 0.8} d={bars} />
      {(isMonocle ? lenses.slice(0, 1) : lenses).map(({ at: [x, y], radius: size, squeeze = 1 }) => {
        const zoom = (size / LENS_RADIUS) * scale;
        return (
          <g key={x} transform={`translate(${x} ${y}) scale(${zoom * squeeze} ${zoom}) translate(-32 -32)`}>
            <Painted name={`wear-lens-${id}`} box={BOX} />
          </g>
        );
      })}
    </>
  );
};

// One piece on its own.
export const WearablePicture: React.FC<{ piece: Wearable }> = ({ piece: { slot, id } }) => (
  <svg className="wearable-picture" viewBox={slot === 'specs' ? '2 4 60 60' : BOX.join(' ')} aria-hidden="true">
    {slot === 'specs' ? <Specs id={id} fit={FLAT_SPECS} /> : <Painted name={`wear-${id}`} box={BOX} />}
  </svg>
);
