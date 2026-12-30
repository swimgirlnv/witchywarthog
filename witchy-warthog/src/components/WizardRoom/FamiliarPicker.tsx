import React, { useEffect, useRef } from 'react';
import { COMPANIONS } from '../../profile/familiars';
import { growthOf } from '../../profile/growth';
import type { Outfit } from '../../profile/outfit';
import type { PlayerStats } from '../../profile/stats';
import FamiliarDrawing from './FamiliarDrawing';
import './WizardRoom.css';

interface Props {
  selectedId: string;
  stats: PlayerStats;
  outfit: Outfit;
  // Moves here straight away, for players who came to pick a familiar.
  autoFocus: boolean;
  onSelect: (id: string) => void;
}

const FamiliarPicker: React.FC<Props> = ({ selectedId, stats, outfit, autoFocus, onSelect }) => {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocus) firstRef.current?.focus();
  }, [autoFocus]);
  return (
    <fieldset>
      <legend>Familiar</legend>
      <div className="flair-options">
        {COMPANIONS.map(({ id, name }, index) => {
          const { level } = growthOf(stats, id);
          return (
          <button
            key={id}
            ref={index === 0 ? firstRef : undefined}
            type="button"
            className={`flair-option ${id === selectedId ? 'selected' : ''}`}
            aria-pressed={id === selectedId}
            onClick={() => onSelect(id === selectedId ? '' : id)}
          >
            <FamiliarDrawing id={id} level={level} outfit={outfit} />
            <strong>{name}</strong>
            <span>Level {level}</span>
          </button>
          );
        })}
      </div>
    </fieldset>
  );
};

export default FamiliarPicker;
