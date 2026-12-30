import React from 'react';
import { COMPANIONS } from '../../profile/familiars';
import { growthOf } from '../../profile/growth';
import type { Outfit } from '../../profile/outfit';
import type { PlayerStats } from '../../profile/stats';
import FamiliarDrawing from './FamiliarDrawing';
import './WizardRoom.css';

interface Props {
  selectedId: string;
  // The current one, until another choice is saved.
  savedId?: string;
  stats: PlayerStats;
  outfit: Outfit;
  onSelect: (id: string) => void;
}

const FamiliarPicker: React.FC<Props> = ({ selectedId, savedId, stats, outfit, onSelect }) => (
  <fieldset>
    <legend>Familiar</legend>
    <div className="flair-options">
      {COMPANIONS.map(({ id, name }) => {
        const { level } = growthOf(stats, id, savedId);
        return (
        <button
          key={id}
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

export default FamiliarPicker;
