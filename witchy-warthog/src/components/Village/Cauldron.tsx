import React, { useRef } from 'react';
import { playSound } from '../../sound/sound';
import { erupt } from './sparks';

// x, size and head start of each bubble.
const BUBBLES = [[82, 9, 0], [104, 13, 0.5], [128, 8, 0.25], [146, 11, 0.8], [164, 7, 0.4], [116, 6, 1]];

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
      <svg viewBox="0 0 240 198" className="cauldron-art" aria-hidden="true">
        <defs>
          <radialGradient id="cauldron-iron" cx="0.36" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#6d6482" /><stop offset="0.45" stopColor="#35304a" /><stop offset="1" stopColor="#14101f" />
          </radialGradient>
          <radialGradient id="cauldron-brew">
            <stop offset="0" stopColor="#e6ff9a" /><stop offset="0.6" stopColor="#6fdc5a" /><stop offset="1" stopColor="#1f8a4c" />
          </radialGradient>
          <radialGradient id="cauldron-glow">
            <stop offset="0" stopColor="#a8ff7a" stopOpacity="0.55" /><stop offset="1" stopColor="#6fdc5a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cauldron-fire" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff0a0" /><stop offset="0.45" stopColor="#ffa62e" /><stop offset="1" stopColor="#e2431e" />
          </linearGradient>
        </defs>
        <ellipse className="cauldron-glow" cx="120" cy="52" rx="110" ry="50" fill="url(#cauldron-glow)" />
        <path d="M76 130 L58 180 M164 130 L182 180" stroke="#1b1628" strokeWidth="13" strokeLinecap="round" />
        <path d="M52 192 L188 178 M52 178 L188 192" stroke="#6b4022" strokeWidth="10" strokeLinecap="round" />
        <g className="cauldron-flames" fill="url(#cauldron-fire)">
          <path d="M76 188 Q58 162 76 134 Q80 152 90 148 Q102 168 94 188 Z" />
          <path d="M96 190 Q82 160 104 130 Q108 150 118 142 Q130 168 118 190 Z" />
          <path d="M120 190 Q110 162 130 134 Q134 150 144 140 Q156 168 144 190 Z" />
          <path d="M146 188 Q138 164 156 138 Q160 152 168 146 Q180 170 166 188 Z" />
        </g>
        <path d="M52 58 Q26 104 72 138 Q120 158 168 138 Q214 104 188 58 Z" fill="url(#cauldron-iron)" stroke="#0d0916" strokeWidth="3" />
        <path d="M44 74 Q24 80 32 100 M196 74 Q216 80 208 100" fill="none" stroke="#4d4663" strokeWidth="6" strokeLinecap="round" />
        <path d="M120 84 l6 14 15 1 -12 10 4 15 -13 -8 -13 8 4 -15 -12 -10 15 -1 Z" fill="none" stroke="#f0c040" strokeWidth="2.5" strokeLinejoin="round" opacity="0.85" />
        <ellipse cx="120" cy="56" rx="78" ry="19" fill="#4d4663" stroke="#0d0916" strokeWidth="3" />
        <ellipse ref={brew} cx="120" cy="56" rx="67" ry="13" fill="url(#cauldron-brew)" />
        <g className="cauldron-bubbles">
          {BUBBLES.map(([x, size, delay]) => (
            <g key={x} style={{ animationDelay: `${-delay * 1.4}s` }}>
              <circle cx={x} cy="54" r={size} fill="#a5f27c" stroke="#eaffc0" strokeWidth="1.5" />
              <circle cx={x - size * 0.35} cy={54 - size * 0.35} r={size * 0.25} fill="#fff" />
            </g>
          ))}
        </g>
      </svg>
      <span className="hall-btn hall-btn-wide cauldron-label">{label}</span>
    </button>
  );
};

export default Cauldron;
