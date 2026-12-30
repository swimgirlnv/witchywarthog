import React, { useRef } from 'react';
import { Painted, type Box } from '../ui/painted';
import { playSound } from '../../sound/sound';
import { erupt } from './sparks';

// x, size and head start of each bubble.
const BUBBLES = [[82, 9, 0], [104, 13, 0.5], [128, 8, 0.25], [146, 11, 0.8], [164, 7, 0.4], [116, 6, 1]];

// Each flame, and the hot part of it.
const FLAMES = [
  ['M74 194Q54 166 76 134Q79 152 90 147Q104 168 95 194Z', 'M80 194Q72 176 82 160Q92 176 88 194Z'],
  ['M145 194Q136 166 158 136Q161 152 169 147Q182 170 167 194Z', 'M151 194Q147 178 159 162Q168 178 162 194Z'],
  ['M94 196Q80 162 104 130Q107 149 118 142Q132 168 119 196Z', 'M100 196Q94 176 107 158Q117 176 113 196Z'],
  ['M119 196Q108 164 130 133Q134 150 145 141Q158 168 145 196Z', 'M125 196Q120 178 132 160Q143 176 138 196Z'],
];

const BOX: Box = [0, -10, 240, 220];

interface CauldronProps {
  label: string;
  disabled: boolean;
  isStill: boolean;
  onPress: () => void;
}

// A button that bubbles when it is pointed at and erupts when it is pressed.
const Cauldron: React.FC<CauldronProps> = ({ label, disabled, isStill, onPress }) => {
  const brew = useRef<SVGEllipseElement>(null);

  const handleClick = () => {
    if (brew.current && !isStill) erupt(brew.current.getBoundingClientRect());
    playSound('alchemy');
    onPress();
  };

  return (
    <button type="button" className={`cauldron ${isStill ? 'still' : ''}`} onClick={handleClick} disabled={disabled}>
      <svg viewBox="0 0 240 212" className="cauldron-art" aria-hidden="true">
        <defs>
          <radialGradient id="cauldron-bubble" cx="0.4" cy="0.35">
            <stop offset="0" stopColor="#f6ffd0" /><stop offset="0.45" stopColor="#8cf070" /><stop offset="1" stopColor="#2fae4c" />
          </radialGradient>
          <radialGradient id="cauldron-glow">
            <stop offset="0" stopColor="#a8ff7a" stopOpacity="0.55" /><stop offset="1" stopColor="#6fdc5a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cauldron-fire" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff0a0" /><stop offset="0.45" stopColor="#ffa62e" /><stop offset="1" stopColor="#e2431e" />
          </linearGradient>
        </defs>
        <ellipse className="cauldron-glow" cx="120" cy="52" rx="110" ry="50" fill="url(#cauldron-glow)" />
        <g className="cauldron-flames">
          {FLAMES.map(([outer, inner]) => (
            <g key={outer}>
              <path d={outer} fill="url(#cauldron-fire)" stroke="#160c22" strokeWidth="2.2" strokeLinejoin="round" />
              <path d={inner} fill="#fff3b0" opacity="0.85" />
            </g>
          ))}
        </g>
        <Painted name="cauldron-pot" box={BOX} />
        <Painted name="cauldron-logs" box={BOX} />
        <ellipse ref={brew} cx="120" cy="56" rx="67" ry="13" fill="none" />
        <g className="cauldron-bubbles">
          {BUBBLES.map(([x, size, delay]) => (
            <g key={x} style={{ animationDelay: `${-delay * 1.4}s` }}>
              <circle cx={x} cy="54" r={size} fill="url(#cauldron-bubble)" stroke="#160c22" strokeWidth="1.8" />
              <path d={`M${x - size * 0.6} ${54 - size * 0.1}q0-${size * 0.5} ${size * 0.5}-${size * 0.55}`} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
        </g>
      </svg>
      <span className="hall-btn hall-btn-wide cauldron-label">{label}</span>
    </button>
  );
};

export default Cauldron;
