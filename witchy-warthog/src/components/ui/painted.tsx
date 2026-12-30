import React from 'react';

// Painted by art/paint.py from the drawings in art/painted, one picture for each part that moves.
const pictures = import.meta.glob('../../assets/painted/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const painted = (name: string): string | undefined => pictures[`../../assets/painted/${name}.webp`];

export type Box = readonly [x: number, y: number, width: number, height: number];

interface PaintedProps extends React.SVGProps<SVGImageElement> {
  name: string;
  // The viewBox of the drawing, so that the picture lands where it was drawn.
  box: Box;
}

// A painted part inside a drawing. It moves like any other shape.
export const Painted: React.FC<PaintedProps> = ({ name, box: [x, y, width, height], ...rest }) => (
  <image href={painted(name)} x={x} y={y} width={width} height={height} preserveAspectRatio="none" {...rest} />
);
