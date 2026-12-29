import React from 'react';
import { KINGDOMS } from './kingdoms';

interface KingdomPickerProps {
  selectedId: string | null;
  takenIds?: string[];
  onSelect: (kingdomId: string) => void;
}

const KingdomPicker: React.FC<KingdomPickerProps> = ({ selectedId, takenIds = [], onSelect }) => (
  <section className="hall-panel hall-parchment" aria-labelledby="kingdom-heading">
    <h2 id="kingdom-heading">Choose your kingdom</h2>
    <div className="kingdom-grid">
      {KINGDOMS.map(kingdom => {
        const isSelected = kingdom.id === selectedId;
        const isTaken = takenIds.includes(kingdom.id);
        return (
          <button
            key={kingdom.id}
            type="button"
            className={`kingdom-tile ${isSelected ? 'selected' : ''}`}
            style={{ '--kingdom': kingdom.color } as React.CSSProperties}
            aria-pressed={isSelected}
            disabled={isTaken}
            onClick={() => onSelect(kingdom.id)}
          >
            <span className="kingdom-emblem" aria-hidden="true"><img src={kingdom.emblem} alt="" /></span>
            <span className="kingdom-name">{kingdom.name}</span>
            <span className="kingdom-desc">{isTaken ? 'Taken by another player' : kingdom.description}</span>
          </button>
        );
      })}
    </div>
  </section>
);

export default KingdomPicker;
