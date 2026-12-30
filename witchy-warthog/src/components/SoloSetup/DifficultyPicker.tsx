import React from 'react';
import { AI_DIFFICULTIES, AI_DIFFICULTY_HINTS, AI_DIFFICULTY_LABELS, type AiDifficulty } from '../../ai/difficulty';

interface DifficultyPickerProps {
  // Null when the rivals differ.
  value: AiDifficulty | null;
  onChange: (level: AiDifficulty) => void;
}

const DifficultyPicker: React.FC<DifficultyPickerProps> = ({ value, onChange }) => (
  <fieldset className="visibility-picker solo-levels">
    <legend className="join-code-label">Difficulty</legend>
    {AI_DIFFICULTIES.map(level => (
      <label key={level} className={`visibility-option ${value === level ? 'selected' : ''}`}>
        <input type="radio" name="difficulty" checked={value === level} onChange={() => onChange(level)} />
        <span className="visibility-label">{AI_DIFFICULTY_LABELS[level]}</span>
        <span className="visibility-hint">{AI_DIFFICULTY_HINTS[level]}</span>
      </label>
    ))}
  </fieldset>
);

export default DifficultyPicker;
