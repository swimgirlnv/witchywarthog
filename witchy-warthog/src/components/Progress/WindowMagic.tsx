import React, { useEffect, useRef } from 'react';
import { STAR_POINTS, sparkleAt } from './magic';
import './WindowMagic.css';

const MOTES = Array.from({ length: 12 }, (_, index) => ({
  left: `${(index * 37 + 6) % 97}%`,
  fontSize: `${10 + (index % 4) * 4}px`,
  animationDuration: `${7 + (index % 5) * 1.4}s`,
  // Already under way when the window opens.
  animationDelay: `${-index * 0.9}s`,
}));

const PICKS = '.ww-card, .ww-choice, .ww-gather-card, .ww-convert-row';

// A slow magic circle and drifting sparks behind the contents of a window, and a burst where the player decides.
const WindowMagic: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = ref.current?.closest('.ww-dialog');
    if (!dialog) return;
    const sparkle = (event: Event) => {
      const button = event.target instanceof Element ? event.target.closest('button') : null;
      if (!button || button.disabled) return;
      if (button.matches('.ww-confirm')) sparkleAt(button, 12);
      else if (button.matches(PICKS)) sparkleAt(button, 6);
    };
    // While capturing, because the click may close the window.
    dialog.addEventListener('click', sparkle, true);
    return () => dialog.removeEventListener('click', sparkle, true);
  }, []);

  return (
    <div ref={ref} className="ww-window-magic" aria-hidden="true">
      <div className="ww-window-circle">
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" /><circle cx="100" cy="100" r="78" /><circle cx="100" cy="100" r="34" />
          <polygon points={STAR_POINTS} />
        </svg>
        <span />
      </div>
      {MOTES.map(style => <i key={style.left} style={style}>✦</i>)}
    </div>
  );
};

export default WindowMagic;
