import React from 'react';
import type { CompanionId } from '../../profile/familiars';
import './WizardRoom.css';

interface EyesProps {
  y: number;
  // Distance of each eye from the middle.
  gap: number;
  size: number;
  color: string;
  lid: string;
}

// The pupils follow the cursor through --look-x and --look-y, which Companion.tsx sets.
const Eyes: React.FC<EyesProps> = ({ y, gap, size, color, lid }) => (
  <>
    <g className="familiar-eyes">
      {[60 - gap, 60 + gap].map(x => (
        <g key={x}>
          <ellipse className="ink" cx={x} cy={y} rx={size} ry={size * 1.1} fill={color} />
          <g className="familiar-pupil">
            <ellipse cx={x} cy={y} rx={size * 0.5} ry={size * 0.75} fill="#1c1029" />
            <circle cx={x + size * 0.25} cy={y - size * 0.4} r={size * 0.24} fill="#fff" />
          </g>
        </g>
      ))}
    </g>
    <path className="familiar-lids" stroke={lid} d={[60 - gap, 60 + gap].map(x => `M${x - size} ${y}q${size} ${size} ${size * 2} 0`).join('')} />
  </>
);

// Each one sits in a 120 by 120 square, with a tail that sways, a body that breathes and a head that turns.
const DRAWINGS: Record<CompanionId, { tail: React.ReactNode; body: React.ReactNode; head: React.ReactNode }> = {
  cat: {
    tail: <path className="ink" fill="#352a4d" d="M82 106q26 0 24-24-1-14-11-18-7 0-4 8 6 4 5 12-2 10-18 9z" />,
    body: <>
      <path className="ink" fill="#352a4d" d="M34 112q-4-34 26-42 30 8 26 42z" />
      <path fill="#51417a" d="M50 80q10 8 20 0 2 16-10 20-12-4-10-20z" />
      <path className="ink" fill="#463867" d="M40 112q0-10 9-10t9 10zM62 112q0-10 9-10t9 10z" />
    </>,
    head: <>
      <path className="ink" fill="#352a4d" d="M31 44L30 14l20 13q10-3 20 0l20-13-1 30q6 32-29 32T31 44z" />
      <path fill="#d98bb4" d="M35 31l0-10 9 7zM85 31l0-10-9 7z" />
      <Eyes y={47} gap={14} size={8} color="#a6f06a" lid="#c9b8f0" />
      <path fill="#ff9fc0" d="M56 58h8l-4 5z" /><path className="line pale" d="M60 63q-1 5-6 4M60 63q1 5 6 4M28 56l-12-3M28 61l-12 2M92 56l12-3M92 61l12 2" />
      <path className="ink" fill="#c33a5e" d="M42 74q18 8 36 0l-1 7q-17 7-34 0z" /><circle className="ink" cx="60" cy="83" r="5" fill="#ffd34d" />
    </>,
  },
  fox: {
    tail: <><path className="ink" fill="#9a6fe0" d="M78 108q34 4 34-28 0-20-16-28 2 14-8 22t-14 18z" /><path fill="#f7e2c4" d="M96 53q15 9 15 26-7 2-10-6-4 2-7-3 4-7 2-17z" /></>,
    body: <>
      <path className="ink" fill="#9a6fe0" d="M34 112q-2-34 26-42 28 8 26 42z" />
      <path fill="#f7e2c4" d="M46 76q14 8 28 0 2 22-14 30-16-8-14-30z" />
      <path className="ink" fill="#6b48b0" d="M40 112q0-10 9-10t9 10zM62 112q0-10 9-10t9 10z" />
      <path className="line" stroke="#d9c0ff" d="M36 96q5-7 9 0-4 5-6 0" />
    </>,
    head: <>
      <path className="ink" fill="#9a6fe0" d="M26 42L24 8l24 16q12-3 24 0L96 8l-2 34q2 14-14 24L60 80 40 66Q24 56 26 42z" />
      <path fill="#4a2f86" d="M31 30l-1-13 11 9zM89 30l1-13-11 9z" />
      <path fill="#f7e2c4" d="M28 48q14 4 22 12 6 4 10 0 4 4 10 0 8-8 22-12-2 10-13 17L60 78 41 65Q30 58 28 48z" />
      <Eyes y={46} gap={15} size={7} color="#7fe0ff" lid="#2b1538" />
      <path className="ink" fill="#2b1538" d="M55 69h10l-5 7z" />
      <path fill="#ffd9ff" d="M60 24l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </>,
  },
  owl: {
    tail: <path className="ink" fill="#3c6cc0" d="M46 104h28l-6 14-8-4-8 4z" />,
    body: <>
      <path className="ink" fill="#4f8be0" d="M30 70q30-20 60 0 8 42-30 42T30 70z" />
      <path className="ink" fill="#356bc4" d="M31 68q-17 18-9 38 14-4 18-18zM89 68q17 18 9 38-14-4-18-18z" />
      <path className="line" stroke="#9fd0ff" d="M25 88q6 2 10-4M25 96q7 0 11-6M95 88q-6 2-10-4M95 96q-7 0-11-6" />
      <path fill="#eef6ff" d="M44 76q16 10 32 0 2 28-16 32-18-4-16-32z" />
      <path className="ink" fill="#8a5cf0" d="M60 82l7 9-7 11-7-11z" />
      <path className="ink" fill="#f0a93a" d="M44 114q4-7 8 0zM68 114q4-7 8 0z" />
    </>,
    head: <>
      <path className="ink" fill="#4f8be0" d="M28 48Q26 24 20 12q18 4 26 10 14-4 28 0 8-6 26-10-6 12-8 36-2 26-32 26T28 48z" />
      <path className="ink" fill="#f0bd45" d="M24 16q20 4 36 24Q76 20 96 16q-6 16-24 20l-12 10-12-10Q30 32 24 16z" />
      <path fill="#eef6ff" d="M32 50a14 14 0 0 1 28 0 14 14 0 0 1 28 0q-2 20-28 20T32 50z" />
      <Eyes y={50} gap={14} size={10} color="#8fe8ff" lid="#2b1538" />
      <path className="ink" fill="#f0a93a" d="M55 57h10l-5 11z" />
    </>,
  },
  serpent: {
    tail: <path className="ink" fill="#3da048" d="M84 104q24 2 26-14 1-8-6-12 1 12-8 13t-16 3z" />,
    body: <>
      <path className="ink" fill="#3da048" d="M22 98q0-16 38-16t38 16-38 16-38-16z" />
      <path className="ink" fill="#4dbb58" d="M32 84q0-13 28-13t28 13-28 13-28-13z" />
      <path className="ink" fill="#4dbb58" d="M47 78q4-14 0-26h26q-4 12 0 26-13 8-26 0z" />
      <path fill="#d3f59a" d="M53 80q3-14 0-26h14q-3 12 0 26-7 4-14 0z" />
      <path className="line" stroke="#2a7a36" d="M54 62h12M54 70h12M30 100l6 5M44 104l5 5M72 104l-5 5M88 100l-6 5" />
    </>,
    head: <>
      <path className="ink" fill="#f07a32" d="M36 44Q16 40 14 18q12 2 24 14zM84 44q20-4 22-26-12 2-24 14z" />
      <path className="ink" fill="#f0bd45" d="M42 24l-4-18 14 12zM78 24l4-18-14 12z" />
      <path className="ink" fill="#4dbb58" d="M32 42q0-26 28-26t28 26q2 14-10 22-8 6-18 6t-18-6q-12-8-10-22z" />
      <path fill="#8fe07a" d="M46 58q14-8 28 0-4 10-14 10t-14-10z" />
      <path fill="#d3f59a" d="M60 20l5 8-5 8-5-8z" />
      <Eyes y={43} gap={15} size={8} color="#ffe45e" lid="#1c4a24" />
      <path className="line" d="M56 58h.1M64 58h.1" /><path className="tongue" d="M60 67v8l-4 5M60 75l4 5" />
    </>,
  },
  deer: {
    tail: <g className="familiar-wings"><path className="ink" fill="#ff8fd0" d="M42 80Q6 40 6 66q0 18 14 20-12 4-8 14 8 12 32-8z" /><path className="ink" fill="#ff8fd0" d="M78 80q36-40 36-14 0 18-14 20 12 4 8 14-8 12-32-8z" /><path fill="#ffd9f0" d="M32 80Q14 58 14 68q1 10 18 12zM88 80q18-22 18-12-1 10-18 12z" /></g>,
    body: <>
      <path className="ink" fill="#c55fc0" d="M38 112q-4-32 22-40 26 8 22 40z" />
      <path fill="#ffe3f5" d="M50 78q10 6 20 0 2 20-10 26-12-6-10-26z" />
      <path className="ink" fill="#8a3a94" d="M43 112q0-9 8-9t8 9zM61 112q0-9 8-9t8 9z" />
      <path className="dots" stroke="#ffd9f0" d="M43 92h.1M46 99h.1M77 92h.1M74 99h.1" />
    </>,
    head: <>
      <path className="antler" d="M46 26Q38 18 38 4M41 16q-8 0-12-7M74 26q8-8 8-22M79 16q8 0 12-7" />
      <path className="ink" fill="#c55fc0" d="M36 36Q16 38 14 26q14-6 26 4zM84 36q20 2 22-10-14-6-26 4z" />
      <path className="ink" fill="#c55fc0" d="M34 42q0-20 26-20t26 20q0 14-10 22-6 12-16 12T44 64Q34 56 34 42z" />
      <path fill="#ffe3f5" d="M46 64q14-8 28 0-4 10-14 10T46 64z" />
      <Eyes y={46} gap={15} size={8} color="#ffc9ec" lid="#4a1650" />
      <path className="ink" fill="#4a1650" d="M54 61h12l-6 6z" />
      <path className="twinkle" fill="#fff2a8" d="M60 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </>,
  },
  wolf: {
    tail: <><path className="ink" fill="#7a4e2c" d="M80 108q28 2 32-20 2-14-8-24-1 14-12 20t-14 12z" /><path fill="#e2c492" d="M105 66q9 10 6 22-6 0-8-6 3-7 2-16z" /></>,
    body: <>
      <path className="ink" fill="#7a4e2c" d="M32 112q-2-34 28-42 30 8 28 42z" />
      <path fill="#e2c492" d="M44 78l7 5 4-3 5 5 5-5 4 3 7-5q2 20-16 28-18-8-16-28z" />
      <path className="ink" fill="#5c3819" d="M39 112q0-10 10-10t10 10zM61 112q0-10 10-10t10 10z" />
      <circle className="ink" cx="60" cy="88" r="7" fill="#3fae5a" /><path fill="none" stroke="#d3ffd9" strokeWidth="1.500" d="M60 83l4 7h-8z" />
    </>,
    head: <>
      <path className="ink" fill="#7a4e2c" d="M28 40L30 10l18 14q12-3 24 0l18-14 2 30 6 14-12 2-6 10-20 14-20-14-6-10-12-2z" />
      <path fill="#3d2410" d="M35 29l0-10 9 7zM85 29l0-10-9 7z" />
      <path fill="#e2c492" d="M34 54l14 2q8 2 12 10 4-8 12-10l14-2-8 11-18 13-18-13z" />
      <path className="ink" fill="#5fc46a" d="M60 34q-10-10 0-24 10 14 0 24zM54 33q-14-2-15-14 12 2 15 14zM66 33q14-2 15-14-12 2-15 14z" />
      <Eyes y={47} gap={15} size={7} color="#7df0a8" lid="#2b1538" />
      <path className="ink" fill="#24140a" d="M53 66h14l-7 7z" />
    </>,
  },
  phoenix: {
    tail: <path className="ink" fill="#f0a93a" d="M52 104q-20 14-38 8 10-4 12-12-12 2-18-4 20 2 34-10zM68 104q20 14 38 8-10-4-12-12 12 2 18-4-20 2-34-10z" />,
    body: <>
      <path className="ink" fill="#f0642e" d="M32 72q28-16 56 0 6 40-28 40T32 72z" />
      <path className="ink familiar-wing-left" fill="#3a8fe0" d="M33 70Q14 82 12 104q8-3 11-8 1 6 5 8 10-8 12-22z" />
      <path className="ink familiar-wing-right" fill="#3a8fe0" d="M87 70q19 12 21 34-8-3-11-8-1 6-5 8-10-8-12-22z" />
      <path fill="#ffd34d" d="M44 78q16 8 32 0 0 26-16 30-16-4-16-30z" />
      <path className="line" stroke="#f0862e" d="M50 88l5 4 5-4 5 4 5-4M53 97l4 3 3-3 3 3 4-3" />
      <path className="ink" fill="#c0801c" d="M44 114q4-7 8 0zM68 114q4-7 8 0z" />
    </>,
    head: <>
      <g className="flame"><path className="ink" fill="#ff8a2e" d="M44 28Q34 14 42 4q4 8 10 10-2-9 8-14 10 5 8 14 6-2 10-10 8 10-2 24z" /><path fill="#ffe45e" d="M52 28q-2-8 2-10 2 3 4 2 0-5 2-8 2 3 2 8 2 1 4-2 4 2 2 10z" /></g>
      <path className="ink" fill="#f0642e" d="M32 48q0-26 28-26t28 26-28 27-28-27z" />
      <path fill="#ffb04a" d="M36 52q12-10 24 2 12-12 24-2-3 20-24 20T36 52z" />
      <Eyes y={47} gap={14} size={8} color="#a8ecff" lid="#4a1408" />
      <path className="ink" fill="#ffd34d" d="M53 56h14l-7 12z" />
    </>,
  },
  raven: {
    tail: <path className="ink" fill="#241a38" d="M46 104h28l-3 15-6-5-5 6-5-6-6 5z" />,
    body: <>
      <path className="ink" fill="#362a54" d="M32 72q28-16 56 0 6 40-28 40T32 72z" />
      <path className="ink" fill="#271c3e" d="M33 70q-17 14-13 38 14-4 20-20zM87 70q17 14 13 38-14-4-20-20z" />
      <path className="line" stroke="#7d62c0" d="M25 88q6 1 10-5M24 97q7-1 11-7M95 88q-6 1-10-5M96 97q-7-1-11-7" />
      <path className="ink" fill="#d8f5dc" d="M49 86q0-10 11-10t11 10q0 6-4 8v6H53v-6q-4-2-4-8z" />
      <path fill="#241a38" d="M53 87a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM61 87a3 3 0 1 0 6 0 3 3 0 1 0-6 0z" /><path className="line" d="M57 96v4M60 96v4M63 96v4" />
      <path className="ink" fill="#8a7fa8" d="M44 114q4-7 8 0zM68 114q4-7 8 0z" />
    </>,
    head: <>
      <path className="ink" fill="#362a54" d="M46 26l-6-14 12 6 3-12 8 11 9-8-1 15z" />
      <path className="ink" fill="#362a54" d="M30 48q0-27 30-27t30 27-30 27-30-27z" />
      <path fill="#4d3d78" d="M35 42q4-14 18-16-12 6-13 18z" />
      <Eyes y={46} gap={14} size={8.5} color="#d29aff" lid="#b9a7dd" />
      <path className="ink" fill="#6f6590" d="M50 54q10-6 20 0-2 16-10 22-8-6-10-22z" /><path className="line" d="M52 60q8 4 16 0" />
    </>,
  },
};

const FamiliarDrawing: React.FC<{ id: CompanionId }> = ({ id }) => {
  const { tail, body, head } = DRAWINGS[id];
  return (
    <svg className="familiar-drawing" viewBox="-4 -4 128 128" aria-hidden="true">
      <ellipse className="familiar-shadow" cx="60" cy="113" rx="44" ry="7" />
      <g className="familiar-tail">{tail}</g>
      <g className="familiar-body">{body}</g>
      <g className="familiar-head">{head}</g>
    </svg>
  );
};

export default FamiliarDrawing;
