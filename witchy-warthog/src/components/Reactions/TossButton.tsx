import React, { useEffect, useRef, useState } from 'react';
import { REACTIONS, ReactionKind } from '../../reactions';
import Icon from '../ui/Icon';
import './Reactions.css';

interface TossButtonProps {
  name: string;
  // True for a moment after a toss, so that nobody can flood the game.
  isResting: boolean;
  onToss: (kind: ReactionKind) => void;
}

// Sits in the corner of a rival. The choices open on top of the rival, where the scrolling row can't cut them off.
const TossButton: React.FC<TossButtonProps> = ({ name, isResting, onToss }) => {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) choicesRef.current?.querySelector('button')?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        className="ww-toss"
        onClick={() => { if (!isResting) setOpen(true); }}
        aria-disabled={isResting}
        aria-expanded={open}
        aria-label={`React to ${name}`}
        title="Toss a sparkle, a hex or a cackle"
      >
        <Icon name="sparkle" />
      </button>
      {open && (
        <div
          ref={choicesRef}
          className="ww-toss-choices"
          role="group"
          aria-label={`Toss at ${name}`}
          onKeyDown={event => { if (event.key === 'Escape') close(); }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
        >
          {REACTIONS.map(({ kind, icon, label }) => (
            <button key={kind} type="button" disabled={isResting} onClick={() => { close(); onToss(kind); }}>
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

export default TossButton;
