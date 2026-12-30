import React from 'react';
import queenArt from '../../assets/avatars/unicorn-usurper.webp';
import { QUEEN_MOODS, type QueenMood } from '../../team';
import Icon from '../ui/Icon';
import '../JoinGame/JoinGame.css';
import './Team.css';

interface QueenPickerProps {
  value: QueenMood | null;
  // Left out for players who aren't the host.
  onChange?: (queen: QueenMood | null) => void;
}

// Whether the players are rivals, or friends who take on Queen Glitterhoof together.
const QueenPicker: React.FC<QueenPickerProps> = ({ value, onChange }) => (
  <>
    <fieldset className="visibility-picker" disabled={!onChange}>
      <legend className="join-code-label">Who you play against</legend>
      <label className={`visibility-option ${value ? '' : 'selected'}`}>
        <input type="radio" name="side" checked={!value} onChange={() => onChange?.(null)} />
        <span className="visibility-label"><Icon name="swords" /> Each other</span>
        <span className="visibility-hint">The most points win</span>
      </label>
      <label className={`visibility-option ${value ? 'selected' : ''}`}>
        <input type="radio" name="side" checked={Boolean(value)} onChange={() => onChange?.('grumpy')} />
        <span className="visibility-label"><img className="queen-portrait" src={queenArt} alt="" />Queen Glitterhoof</span>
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
  </>
);

export default QueenPicker;
