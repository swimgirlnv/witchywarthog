import React, { useRef } from 'react';
import { Painted, type Box } from '../ui/painted';
import { playSound } from '../../sound/sound';
import { erupt } from './sparks';

// x, size and head start of each bubble.
const BUBBLES = [[82, 9, 0], [104, 13, 0.5], [128, 8, 0.25], [146, 11, 0.8], [164, 7, 0.4], [116, 6, 1]];

// Each flame, and the hot part of it.
const FLAMES = [
  ['M52 194Q32 166 54 134Q57 152 68 147Q82 168 73 194Z', 'M58 194Q50 176 60 160Q70 176 66 194Z'],
  ['M167 194Q158 166 180 136Q183 152 191 147Q204 170 189 194Z', 'M173 194Q169 178 181 162Q190 178 184 194Z'],
  ['M89 196Q75 162 99 130Q102 149 113 142Q127 168 114 196Z', 'M95 196Q89 176 102 158Q112 176 108 196Z'],
  ['M124 196Q113 164 135 133Q139 150 150 141Q163 168 150 196Z', 'M130 196Q125 178 137 160Q148 176 143 196Z'],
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
