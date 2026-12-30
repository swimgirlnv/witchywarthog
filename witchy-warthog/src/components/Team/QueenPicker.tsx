import React from 'react';
import queenArt from '../../assets/avatars/unicorn-usurper.webp';
import { QUEEN_MOODS, type QueenMood } from '../../team';
import '../JoinGame/JoinGame.css';
import './Team.css';

interface QueenPickerProps {
  value: QueenMood | null;
  // Left out for players who aren't the host.
  onChange?: (queen: QueenMood | null) => void;
}

// Whether the players are rivals, or friends who take on Queen Glitterhoof together.
const QueenPicker: React.FC<QueenPickerProps> = ({ value, onChange }) => (
  <section className={`hall-panel queen-picker ${value ? 'team' : ''}`} aria-label="Who you play against">
    <img className="queen-portrait" src={queenArt} alt="" />
    <div>
      <fieldset className="visibility-picker" disabled={!onChange}>
        <legend className="join-code-label">Who you play against</legend>
        <label className={`visibility-option ${value ? '' : 'selected'}`}>
          <input type="radio" name="side" checked={!value} onChange={() => onChange?.(null)} />
          <span className="visibility-label">Each other</span>
          <span className="visibility-hint">The most points win</span>
        </label>
        <label className={`visibility-option ${value ? 'selected' : ''}`}>
          <input type="radio" name="side" checked={Boolean(value)} onChange={() => onChange?.('grumpy')} />
          <span className="visibility-label">Queen Glitterhoof</span>
          <span className="visibility-hint">All your points together against hers</span>
        </label>
      </fieldset>
      {value && (
        <fieldset className="visibility-picker queen-moods" disabled={!onChange}>
          <legend className="join-code-label">Her mood</legend>
          {QUEEN_MOODS.map(({ id, label }) => (
            <label key={id} className={`visibility-option ${value === id ? 'selected' : ''}`}>
              <input type="radio" name="mood" checked={value === id} onChange={() => onChange?.(id)} />
              <span className="visibility-label">{label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  </section>
);

export default QueenPicker;
