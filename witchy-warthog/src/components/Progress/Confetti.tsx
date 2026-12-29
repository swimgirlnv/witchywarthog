import React, { useEffect, useState } from 'react';

const COLORS = ['#f0c040', '#b79be8', '#7fd1a8', '#ff9c8d', '#8fc4ff'];
const SHAPES = ['★', '✦', '●'];
const PIECES = 44;
const LASTS_MS = 6000;

// One shower of stars over the final scores.
const Confetti: React.FC<{ delayMs: number }> = ({ delayMs }) => {
  const [pieces] = useState(() => Array.from({ length: PIECES }, (_, index) => ({
    shape: SHAPES[index % SHAPES.length],
    style: {
      left: `${Math.random() * 100}%`,
      color: COLORS[index % COLORS.length],
      fontSize: `${14 + Math.random() * 16}px`,
      animationDelay: `${delayMs + Math.random() * 1200}ms`,
      animationDuration: `${2.4 + Math.random() * 2}s`,
    },
  })));
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsOver(true), delayMs + LASTS_MS);
    return () => clearTimeout(timer);
  }, [delayMs]);

  if (isOver) return null;
  return (
    <div className="ww-confetti" aria-hidden="true">
      {pieces.map(({ shape, style }, index) => <span key={index} style={style}>{shape}</span>)}
    </div>
  );
};

export default Confetti;
